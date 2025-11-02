import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcrypt';
import { randomUUID } from 'crypto';
import {
  Prisma,
  AuthProvider,
  Organization,
  User,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { BetterAuthProvider } from './providers/better-auth.provider';
import type {
  BetterAuthTokenResponse,
  BetterAuthUserResponse,
} from './providers/better-auth.provider';

export interface RequestContext {
  userAgent?: string;
  ipAddress?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresIn: number;
}

export type SanitizedUser = Omit<User, 'passwordHash'> & {
  organization?: Organization | null;
};

export interface AuthResponse {
  user: SanitizedUser;
  tokens: TokenPair;
  providerTokens?: BetterAuthTokenResponse | null;
  message: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly useBetterAuthProvider: boolean;
  private readonly accessTokenSecret: string;
  private readonly accessTokenExpiresInSeconds: number;
  private readonly refreshTokenSecret: string;
  private readonly refreshTokenExpiresInSeconds: number;
  private readonly refreshTokenTtlMs: number;
  private readonly publicEmailDomains = new Set([
    'gmail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'icloud.com',
    'me.com',
    'mac.com',
    'protonmail.com',
    'aol.com',
    'live.com',
    'msn.com',
  ]);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly betterAuthProvider: BetterAuthProvider,
  ) {
    const provider = (
      this.config.get<string>('AUTH_PROVIDER') || 'local'
    ).toLowerCase();
    this.useBetterAuthProvider = provider === 'better-auth';
    this.accessTokenSecret =
      this.config.get<string>('JWT_ACCESS_SECRET') ?? 'change-me';
    const accessTokenDuration =
      this.config.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    this.accessTokenExpiresInSeconds =
      this.timespanToSeconds(accessTokenDuration);
    this.refreshTokenSecret =
      this.config.get<string>('JWT_REFRESH_SECRET') ??
      this.config.get<string>('JWT_ACCESS_SECRET') ??
      'change-me';
    const refreshTokenDuration =
      this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    this.refreshTokenExpiresInSeconds =
      this.timespanToSeconds(refreshTokenDuration);
    this.refreshTokenTtlMs = this.refreshTokenExpiresInSeconds * 1000;
  }

  async register(
    dto: RegisterDto,
    context?: RequestContext,
  ): Promise<AuthResponse> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new BadRequestException(
        'An account with this email address already exists. Please try logging in instead.',
      );
    }

    const organizationId = await this.ensureOrganizationId({
      email: dto.email,
      organizationId: dto.organizationId,
      organizationName: dto.organizationName,
      organizationDomain: dto.organizationDomain,
    });

    if (this.shouldUseBetterAuth()) {
      const providerUser = await this.betterAuthProvider.registerUser({
        email: dto.email,
        password: dto.password,
        name: dto.name,
      });

      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          name: providerUser?.name ?? dto.name,
          authProvider: AuthProvider.BETTER_AUTH,
          authProviderId: providerUser?.id,
          isEmailVerified: providerUser?.emailVerified ?? false,
          roles: this.mapRolesFromProvider(providerUser?.roles),
          organizationId,
        },
        include: {
          organization: true,
        },
      });
      return this.buildAuthResponse(
        user,
        context,
        null,
        `Welcome aboard, ${user.name || 'there'}! Your account has been successfully created.`,
      );
    }

    const passwordHash = await hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash,
        authProvider: AuthProvider.LOCAL,
        roles: [UserRole.MEMBER],
        organizationId,
      },
      include: {
        organization: true,
      },
    });

    return this.buildAuthResponse(
      user,
      context,
      null,
      `Welcome aboard, ${user.name || 'there'}! Your account has been successfully created.`,
    );
  }

  async login(dto: LoginDto, context?: RequestContext): Promise<AuthResponse> {
    if (this.shouldUseBetterAuth()) {
      const providerTokens = await this.betterAuthProvider.authenticate({
        email: dto.email,
        password: dto.password,
      });

      if (!providerTokens?.user) {
        throw new UnauthorizedException(
          'Invalid email or password. Please check your credentials and try again.',
        );
      }

      const user = await this.syncProviderUser(providerTokens.user);
      await this.updateLastLogin(user.id);
      return this.buildAuthResponse(
        user,
        context,
        providerTokens,
        `Welcome back, ${user.name || 'there'}! You've been successfully logged in.`,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        organization: true,
      },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException(
        'Invalid email or password. Please check your credentials and try again.',
      );
    }

    if (user.status === UserStatus.DISABLED) {
      throw new ForbiddenException(
        'Your account has been disabled. Please contact support for assistance.',
      );
    }

    const passwordValid = await compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException(
        'Invalid email or password. Please check your credentials and try again.',
      );
    }

    await this.updateLastLogin(user.id);
    return this.buildAuthResponse(
      user,
      context,
      null,
      `Welcome back, ${user.name || 'there'}! You've been successfully logged in.`,
    );
  }

  async refresh(
    refreshToken: string,
    context?: RequestContext,
  ): Promise<AuthResponse> {
    let payload: { sub: string; sid: string };
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.refreshTokenSecret,
      });
    } catch (error) {
      throw new UnauthorizedException(
        'Your session has expired. Please log in again.',
      );
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
    });

    if (!session) {
      throw new UnauthorizedException(
        'Your session is no longer valid. Please log in again.',
      );
    }

    if (session.revokedAt) {
      throw new UnauthorizedException(
        'Your session has been revoked. Please log in again.',
      );
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException(
        'Your session has expired. Please log in again.',
      );
    }

    const matches = await compare(refreshToken, session.refreshTokenHash);
    if (!matches) {
      throw new UnauthorizedException(
        'Invalid session token. Please log in again.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        organization: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException(
        'User account no longer exists. Please contact support.',
      );
    }

    if (user.status === UserStatus.DISABLED) {
      throw new ForbiddenException(
        'Your account has been disabled. Please contact support for assistance.',
      );
    }

    const tokens = await this.issueTokens(user, context, session.id);
    await this.updateLastLogin(user.id);

    return {
      user: this.sanitizeUser(user),
      tokens,
      providerTokens: null,
      message: 'Your session has been successfully refreshed.',
    };
  }

  async logout(
    refreshToken: string,
  ): Promise<{ success: boolean; message: string }> {
    let payload: { sid: string };
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.refreshTokenSecret,
      });
    } catch (error) {
      throw new UnauthorizedException('Invalid session token.');
    }

    await this.prisma.session.updateMany({
      where: { id: payload.sid, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (this.shouldUseBetterAuth()) {
      try {
        await this.betterAuthProvider.revokeSession(refreshToken);
      } catch (error) {
        this.logger.warn('Unable to revoke session with Better Auth: ' + error);
      }
    }

    return {
      success: true,
      message: 'You have been successfully logged out. See you again soon!',
    };
  }

  async getActiveSessions(userId: string) {
    if (!userId) {
      throw new UnauthorizedException(
        'Unable to retrieve sessions. Please log in again.',
      );
    }

    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        createdAt: true,
        expiresAt: true,
        ipAddress: true,
        userAgent: true,
      },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    if (!userId) {
      throw new UnauthorizedException(
        'Unable to revoke session. Please log in again.',
      );
    }

    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session || session.userId !== userId) {
      throw new ForbiddenException(
        'Unable to revoke this session. You can only revoke your own sessions.',
      );
    }

    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });

    return { success: true, message: 'Session has been successfully revoked.' };
  }

  private async buildAuthResponse(
    user: User,
    context: RequestContext | undefined,
    providerTokens: BetterAuthTokenResponse | null,
    message: string,
  ): Promise<AuthResponse> {
    const tokens = await this.issueTokens(user, context);
    return {
      user: this.sanitizeUser(user),
      tokens,
      providerTokens,
      message,
    };
  }

  private async issueTokens(
    user: User,
    context?: RequestContext,
    sessionId?: string,
  ): Promise<TokenPair> {
    const payload = {
      sub: user.id,
      email: user.email,
      roles: user.roles ?? [],
      provider: user.authProvider,
      organizationId: user.organizationId,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.accessTokenSecret,
      expiresIn: this.accessTokenExpiresInSeconds,
    });

    const sid = sessionId ?? randomUUID();
    const refreshToken = this.jwtService.sign(
      { sub: user.id, sid },
      {
        secret: this.refreshTokenSecret,
        expiresIn: this.refreshTokenExpiresInSeconds,
      },
    );
    const refreshTokenHash = await hash(refreshToken, 12);
    const expiresAt = new Date(Date.now() + this.refreshTokenTtlMs);

    if (sessionId) {
      await this.prisma.session.update({
        where: { id: sid },
        data: {
          refreshTokenHash,
          expiresAt,
          revokedAt: null,
          userAgent: context?.userAgent,
          ipAddress: context?.ipAddress,
        },
      });
    } else {
      await this.prisma.session.create({
        data: {
          id: sid,
          userId: user.id,
          refreshTokenHash,
          expiresAt,
          userAgent: context?.userAgent,
          ipAddress: context?.ipAddress,
        },
      });
    }

    return {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: this.accessTokenExpiresInSeconds,
      refreshTokenExpiresIn: this.refreshTokenExpiresInSeconds,
    };
  }

  private sanitizeUser(
    user: User & { organization?: Organization | null },
  ): SanitizedUser {
    const { passwordHash, ...safeUser } = user;
    const sanitized: SanitizedUser = {
      ...(safeUser as Omit<User, 'passwordHash'>),
      roles: user.roles ?? [],
    };

    if (Object.prototype.hasOwnProperty.call(user, 'organization')) {
      sanitized.organization = user.organization ?? null;
    }

    return sanitized;
  }

  private mapRolesFromProvider(roles?: string[] | null): UserRole[] {
    if (!roles?.length) {
      return [UserRole.MEMBER];
    }
    const normalized = roles.map((role) => role.toUpperCase());
    const allowed = new Set(Object.values(UserRole));
    const mapped = normalized.filter((role): role is UserRole =>
      allowed.has(role as UserRole),
    );
    return mapped.length ? mapped : [UserRole.MEMBER];
  }

  private async syncProviderUser(
    providerUser: BetterAuthUserResponse,
  ): Promise<User & { organization: Organization | null }> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: providerUser.email },
      select: {
        id: true,
        organizationId: true,
      },
    });

    const organizationId =
      existingUser?.organizationId ??
      (await this.ensureOrganizationId({ email: providerUser.email }));

    const data: Prisma.UserUpsertArgs['create'] = {
      email: providerUser.email,
      name: providerUser.name,
      authProvider: AuthProvider.BETTER_AUTH,
      authProviderId: providerUser.id,
      isEmailVerified: providerUser.emailVerified ?? true,
      roles: this.mapRolesFromProvider(providerUser.roles),
      organizationId,
    };

    const organizationIdForUpdate =
      existingUser?.organizationId ?? organizationId;

    const user = await this.prisma.user.upsert({
      where: { email: providerUser.email },
      update: {
        name: providerUser.name,
        authProviderId: providerUser.id,
        isEmailVerified: providerUser.emailVerified ?? true,
        roles: this.mapRolesFromProvider(providerUser.roles),
        status: UserStatus.ACTIVE,
        organizationId: organizationIdForUpdate,
      },
      create: data,
      include: {
        organization: true,
      },
    });

    return user;
  }

  private async updateLastLogin(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLogin: new Date() },
    });
  }

  private shouldUseBetterAuth(): boolean {
    return this.useBetterAuthProvider && this.betterAuthProvider.isConfigured;
  }

  private async ensureOrganizationId(options: {
    email: string;
    organizationId?: string;
    organizationName?: string;
    organizationDomain?: string;
  }): Promise<string> {
    if (options.organizationId) {
      const organization = await this.prisma.organization.findUnique({
        where: { id: options.organizationId },
      });
      if (!organization) {
        throw new BadRequestException(
          'The specified organization could not be found. Please check and try again.',
        );
      }
      return organization.id;
    }

    const normalizedDomain = this.sanitizeDomain(
      options.organizationDomain ?? this.extractDomain(options.email),
    );
    const isPublicDomain =
      normalizedDomain && this.isPublicEmailDomain(normalizedDomain);

    if (normalizedDomain && !isPublicDomain) {
      const existingByDomain = await this.prisma.organization.findUnique({
        where: { domain: normalizedDomain },
      });
      if (existingByDomain) {
        return existingByDomain.id;
      }
    }

    if (options.organizationName) {
      const trimmedName = options.organizationName.trim();
      const sanitizedDomain =
        normalizedDomain && !isPublicDomain ? normalizedDomain : null;
      const organization = await this.prisma.organization.upsert({
        where: { name: trimmedName },
        update: {
          domain: sanitizedDomain ?? undefined,
        },
        create: {
          name: trimmedName,
          domain: sanitizedDomain,
        },
      });
      return organization.id;
    }

    if (normalizedDomain && !isPublicDomain) {
      const generatedName =
        this.deriveOrganizationNameFromDomain(normalizedDomain);
      const organization = await this.prisma.organization.upsert({
        where: { name: generatedName },
        update: {
          domain: normalizedDomain,
        },
        create: {
          name: generatedName,
          domain: normalizedDomain,
        },
      });
      return organization.id;
    }

    const fallbackName = this.buildPersonalOrganizationName(options.email);
    const organization = await this.prisma.organization.upsert({
      where: { name: fallbackName },
      update: {},
      create: {
        name: fallbackName,
      },
    });
    return organization.id;
  }

  private extractDomain(email: string): string | null {
    const atIndex = email.lastIndexOf('@');
    if (atIndex === -1 || atIndex === email.length - 1) {
      return null;
    }
    return email
      .slice(atIndex + 1)
      .trim()
      .toLowerCase();
  }

  private sanitizeDomain(domain?: string | null): string | null {
    if (!domain) {
      return null;
    }
    return domain.trim().toLowerCase() || null;
  }

  private isPublicEmailDomain(domain?: string | null): boolean {
    if (!domain) {
      return false;
    }
    return this.publicEmailDomains.has(domain.toLowerCase());
  }

  private deriveOrganizationNameFromDomain(domain: string): string {
    const withoutTld = domain.replace(/\.[\w-]+$/, '');
    const cleaned = withoutTld.replace(/[._-]+/g, ' ');
    const formatted = this.titleCase(cleaned);
    return formatted ? `${formatted} (${domain})` : domain;
  }

  private buildPersonalOrganizationName(email: string): string {
    const [localPart] = email.split('@');
    const cleaned = localPart?.replace(/[._-]+/g, ' ') ?? email;
    const formatted = this.titleCase(cleaned);
    return `Personal - ${formatted || email} (${email})`;
  }

  private titleCase(value: string): string {
    return value
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private timespanToSeconds(value: string): number {
    const trimmed = value.trim();
    const match = /^(\d+)([smhd])?$/i.exec(trimmed);
    if (!match) {
      const parsed = Number(trimmed);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
      throw new Error(`Unable to parse timespan value: ${value}`);
    }

    const amount = Number(match[1]);
    const unit = match[2]?.toLowerCase();

    switch (unit) {
      case 's':
        return amount;
      case 'm':
        return amount * 60;
      case 'h':
        return amount * 60 * 60;
      case 'd':
        return amount * 60 * 60 * 24;
      default:
        return amount;
    }
  }
}
