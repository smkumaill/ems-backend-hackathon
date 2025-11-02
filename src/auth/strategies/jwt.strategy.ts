import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { UserStatus } from '@prisma/client';

interface JwtPayload {
  sub: string;
  email: string;
  roles?: string[];
  provider?: string;
  organizationId?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey:
        configService.get<string>('JWT_ACCESS_SECRET') || 'change-me',
      ignoreExpiration: false,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        roles: true,
        authProvider: true,
        authProviderId: true,
        status: true,
        isEmailVerified: true,
        organizationId: true,
        organization: {
          select: {
            id: true,
            name: true,
            domain: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        lastLogin: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }

    if (user.status === UserStatus.DISABLED) {
      throw new UnauthorizedException('User account is disabled');
    }

    return {
      ...user,
      roles: user.roles ?? [],
      organization: user.organization ?? null,
    };
  }
}
