import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosInstance } from 'axios';

export interface BetterAuthRegisterPayload {
  email: string;
  password: string;
  name?: string;
}

export interface BetterAuthLoginPayload {
  email: string;
  password: string;
}

export interface BetterAuthTokenResponse {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  refreshExpiresIn?: number;
  sessionId?: string;
  user?: BetterAuthUserResponse;
  [key: string]: unknown;
}

export interface BetterAuthUserResponse {
  id: string;
  email: string;
  name?: string;
  emailVerified?: boolean;
  roles?: string[];
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

@Injectable()
export class BetterAuthProvider {
  private readonly logger = new Logger(BetterAuthProvider.name);
  private readonly http: AxiosInstance;
  private readonly apiKey?: string;
  private readonly registerUrl?: string;
  private readonly loginUrl?: string;
  private readonly verifyUrl?: string;
  private readonly refreshUrl?: string;
  private readonly logoutUrl?: string;

  constructor(private readonly config: ConfigService) {
    this.http = axios.create({
      timeout: this.config.get<number>('BETTER_AUTH_TIMEOUT_MS') ?? 10000,
    });
    this.apiKey = this.config.get<string>('BETTER_AUTH_API_KEY');
    this.registerUrl = this.config.get<string>('BETTER_AUTH_REGISTER_URL');
    this.loginUrl = this.config.get<string>('BETTER_AUTH_LOGIN_URL');
    this.verifyUrl = this.config.get<string>('BETTER_AUTH_VERIFY_URL');
    this.refreshUrl = this.config.get<string>('BETTER_AUTH_REFRESH_URL');
    this.logoutUrl = this.config.get<string>('BETTER_AUTH_LOGOUT_URL');
  }

  get isConfigured(): boolean {
    return Boolean(this.loginUrl && this.verifyUrl);
  }

  async registerUser(
    payload: BetterAuthRegisterPayload,
  ): Promise<BetterAuthUserResponse | null> {
    if (!this.registerUrl) {
      this.logger.warn('Better Auth register URL not configured');
      return null;
    }

    const response = await this.post<BetterAuthUserResponse>(
      this.registerUrl,
      payload,
    );
    return response ?? null;
  }

  async authenticate(
    payload: BetterAuthLoginPayload,
  ): Promise<BetterAuthTokenResponse | null> {
    if (!this.loginUrl) {
      this.logger.warn('Better Auth login URL not configured');
      return null;
    }

    return this.post<BetterAuthTokenResponse>(this.loginUrl, payload);
  }

  async verifyAccessToken(
    token: string,
  ): Promise<BetterAuthTokenResponse | null> {
    if (!this.verifyUrl) {
      this.logger.warn('Better Auth verify URL not configured');
      return null;
    }

    return this.post<BetterAuthTokenResponse>(this.verifyUrl, { token });
  }

  async refreshToken(token: string): Promise<BetterAuthTokenResponse | null> {
    if (!this.refreshUrl) {
      this.logger.warn('Better Auth refresh URL not configured');
      return null;
    }

    return this.post<BetterAuthTokenResponse>(this.refreshUrl, { token });
  }

  async revokeSession(refreshToken: string): Promise<void> {
    if (!this.logoutUrl) {
      this.logger.warn('Better Auth logout URL not configured');
      return;
    }

    await this.post(this.logoutUrl, { token: refreshToken });
  }

  private async post<T>(url: string, data: unknown): Promise<T | null> {
    try {
      const headers = this.buildHeaders();
      const response = await this.http.post<T>(url, data, { headers });
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;
      const message =
        axiosError.response?.data ??
        axiosError.message ??
        'Unknown Better Auth error';
      this.logger.error(
        `Better Auth request failed for ${url}: ${JSON.stringify(message)}`,
      );
      throw new ServiceUnavailableException(
        'Unable to communicate with Better Auth provider',
      );
    }
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    return headers;
  }
}
