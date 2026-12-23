import { currentLocale, localizedPath } from '@/lib/i18n/locale-path';
import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8085';
const REFRESH_ENDPOINT = '/api/v1/auth/refresh';
/** Server time minus this computer's time, in ms (see rememberClockSkew). */
const CLOCK_SKEW_KEY = 'zd:clockSkewMs';
const SIGN_IN_ENDPOINTS = [
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/google',
  '/api/v1/auth/phone/',
  '/api/v1/auth/email/',
];

class ApiClient {
  private client: AxiosInstance;
  private refreshPromise: Promise<string | null> | null = null;
  private isRedirectingToPricing = false;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        if (this.isRefreshRequest(config)) {
          return config;
        }

        const token = await this.ensureValidAccessToken();
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // Content language resolution on the server (CONTRACT §1): ?lang= > Accept-Language > user > am
        if (config.headers && !config.headers['Accept-Language'] && typeof window !== 'undefined') {
          config.headers['Accept-Language'] = currentLocale();
        }

        // If the request data is FormData and Content-Type is multipart/form-data,
        // remove it so axios can automatically set it with the correct boundary
        if (config.data instanceof FormData && config.headers) {
          const contentType = config.headers['Content-Type'];
          if (contentType === 'multipart/form-data' || contentType === 'application/json') {
            delete config.headers['Content-Type'];
          }
          // Use a much longer timeout for file uploads (5 minutes)
          if (!config.timeout || config.timeout <= 30000) {
            config.timeout = 5 * 60 * 1000;
          }
        }

        return config;
      },
      (error: AxiosError) => {
        return Promise.reject(error);
      }
    );

    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        return response;
      },
      async (error: AxiosError) => {
        // Debug: Log all errors in development

        // Handle subscription errors first - if handled, don't propagate the error
        const isSubscriptionErrorHandled = this.handleSubscriptionErrors(error);
        if (isSubscriptionErrorHandled) {
          // Return a never-resolving promise to prevent component error handlers from executing
          // The page will redirect before this matters
          return new Promise(() => {});
        }

        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean; _rateRetries?: number };

        // 429 RATE_LIMIT_EXCEEDED (backend: 100 API requests/min per IP, refilled each minute).
        // Retry idempotent GETs with backoff so busy back-office screens recover on their own.
        if (error.response?.status === 429 && originalRequest && (originalRequest.method ?? 'get').toLowerCase() === 'get') {
          const n = originalRequest._rateRetries ?? 0;
          if (n < 3) {
            originalRequest._rateRetries = n + 1;
            await new Promise((r) => setTimeout(r, [4000, 12000, 30000][n]));
            return this.client(originalRequest);
          }
        }

        if (
          error.response?.status === 401 &&
          !originalRequest._retry &&
          !this.isRefreshRequest(originalRequest) &&
          !this.isSignInRequest(originalRequest)
        ) {
          originalRequest._retry = true;

          const accessToken = await this.refreshAccessToken();
          if (accessToken) {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            }

            return this.client(originalRequest);
          }

          return Promise.reject(error);
        }

        return Promise.reject(error);
      }
    );
  }

  private decodeJwtPayload(token: string): { exp?: number; iat?: number } | null {
    try {
      const base64Url = token.split('.')[1];
      if (!base64Url) {
        return null;
      }

      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      const json = atob(padded);
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  private isTokenExpired(token: string): boolean {
    const payload = this.decodeJwtPayload(token);
    if (!payload?.exp) {
      return true;
    }

    // Judged on the server's clock: a computer clock far ahead would otherwise refresh before every request.
    const now = Math.floor((Date.now() + this.clockSkewMs()) / 1000);
    return payload.exp <= now;
  }

  /** Server time minus this computer's time, measured when the last access token arrived (its `iat`). */
  private clockSkewMs(): number {
    if (typeof window === 'undefined') return 0;
    const n = Number(localStorage.getItem(CLOCK_SKEW_KEY));
    return Number.isFinite(n) ? n : 0;
  }

  private rememberClockSkew(accessToken: string): void {
    const iat = this.decodeJwtPayload(accessToken)?.iat;
    if (!iat) return;
    const skew = iat * 1000 - Date.now();
    // Within a minute is network delay, not a wrong clock.
    localStorage.setItem(CLOCK_SKEW_KEY, String(Math.abs(skew) < 60_000 ? 0 : skew));
  }

  private async ensureValidAccessToken(): Promise<string | null> {
    const accessToken = this.getAccessToken();
    if (!accessToken) {
      return null;
    }

    if (!this.isTokenExpired(accessToken)) {
      return accessToken;
    }

    return this.refreshAccessToken();
  }

  private async refreshAccessToken(): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const refreshToken = this.getRefreshToken();
        // The server decides whether the refresh token is still good (the device clock may be wrong).
        if (!refreshToken) {
          this.handleAuthFailure();
          return null;
        }

        const response = await axios.post(`${API_BASE_URL}${REFRESH_ENDPOINT}`, {
          refreshToken,
        });

        const { accessToken, refreshToken: newRefreshToken } = response.data.data;
        this.setTokens(accessToken, newRefreshToken ?? refreshToken);

        return accessToken;
      } catch (caught) {
        // Only a refusal ends the sign-in. A network error, timeout, 429 or 5xx (for example during a
        // deploy) keeps the tokens: this request fails, and the next one tries again.
        const status = (caught as AxiosError)?.response?.status;
        if (status === 400 || status === 401 || status === 403) {
          this.handleAuthFailure();
        }
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('accessToken');
  }

  private getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('refreshToken');
  }

  private isRefreshRequest(config?: InternalAxiosRequestConfig): boolean {
    return config?.url?.includes(REFRESH_ENDPOINT) ?? false;
  }

  /**
   * Sign-in calls answer 401 for a wrong password or code. That is not an expired session:
   * pass the error to the form instead of refreshing (which, signed out, reloads /login).
   */
  private isSignInRequest(config?: InternalAxiosRequestConfig): boolean {
    const url = config?.url ?? '';
    return SIGN_IN_ENDPOINTS.some((path) => url.includes(path));
  }

  /**
   * Paywall errors (FREE_USAGE_EXCEEDED, SUBSCRIPTION_REQUIRED, ...) send the user to the
   * pricing page of the current locale. Returns true when the error was handled.
   */
  private handleSubscriptionErrors(error: AxiosError): boolean {
    if (typeof window === 'undefined' || this.isRedirectingToPricing) {
      return false;
    }

    const errorData = error.response?.data as {
      errorCode?: string;
      code?: string;
      exception?: string;
      message?: string;
      error?: { code?: string; message?: string };
    } | undefined;

    // Premium gates answer 403 with error.code SUBSCRIPTION_REQUIRED | FREE_USAGE_EXCEEDED (CONTRACT §8, BE-3).
    // 402 is still accepted from older servers. Admin calls never redirect.
    const status = error.response?.status;
    if (status !== 403 && status !== 402) {
      return false;
    }
    if (error.config?.url?.includes('/api/v1/admin/')) {
      return false;
    }

    const errorCode = errorData?.error?.code || errorData?.errorCode || errorData?.code;
    const isSubscriptionError = errorCode === 'FREE_USAGE_EXCEEDED' || errorCode === 'SUBSCRIPTION_REQUIRED' ||
      (status === 402 && errorCode === 'PREMIUM_REQUIRED');

    if (!isSubscriptionError) {
      return false;
    }

    this.isRedirectingToPricing = true;
    const reason = errorCode === 'FREE_USAGE_EXCEEDED' ? 'free_usage_exceeded' : 'subscription_required';

    // Replace-style navigation (no back navigation), keeping the current locale
    window.location.replace(localizedPath(`/pricing?reason=${reason}`));
    return true;
  }

  private handleAuthFailure(): void {
    this.clearTokens();
    if (typeof window !== 'undefined') {
      window.location.href = localizedPath('/login');
    }
  }

  private clearTokens(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('auth-storage');
      localStorage.removeItem(CLOCK_SKEW_KEY);
    }
  }

  public getClient(): AxiosInstance {
    return this.client;
  }

  /** Store freshly issued tokens (just received from the server, so their `iat` tells the server's time). */
  public setTokens(accessToken: string, refreshToken: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      this.rememberClockSkew(accessToken);
    }
  }

  public async ensureSession(): Promise<boolean> {
    const accessToken = this.getAccessToken();
    if (accessToken && !this.isTokenExpired(accessToken)) {
      return true;
    }

    const refreshedToken = await this.refreshAccessToken();
    return !!refreshedToken;
  }

  /**
   * Asks the server to end this sign-in session, with the stored access token as it is: the server
   * accepts an expired one for logout, so no refresh (which could fail and redirect) is needed first.
   * Errors are ignored: signing out locally must never depend on the network.
   */
  public async revokeSession(): Promise<void> {
    const accessToken = this.getAccessToken();
    if (!accessToken) return;
    try {
      await axios.post(`${API_BASE_URL}/api/v1/auth/logout`, null, {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 10000,
      });
    } catch {
      // ignored: the tokens are cleared locally anyway
    }
  }

  public logout(): void {
    this.clearTokens();
  }
}

export const apiClient = new ApiClient();
export default apiClient.getClient();
