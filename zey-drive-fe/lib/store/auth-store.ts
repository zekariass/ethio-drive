import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AxiosError } from 'axios';
import { User, AuthResponse, ApiResponse } from '@/lib/types';
import { apiClient } from '@/lib/api/client';
import api from '@/lib/api/client';

export interface EmailCodeRequest {
  method: 'code' | 'password';
  resendCooldownSeconds: number;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  selectedLicenceCategoryId: number | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName?: string, jurisdictionId?: number, languageIds?: number[]) => Promise<void>;
  googleLogin: (idToken: string, jurisdictionId?: number, languageIds?: number[]) => Promise<void>;
  /** Sends the 6-digit SMS code; resolves with the resend cooldown in seconds. */
  requestPhoneOtp: (phoneNumber: string) => Promise<number>;
  /** Verifies the SMS code and signs in (the account is created on first sign-in). */
  phoneLogin: (phoneNumber: string, otp: string) => Promise<void>;
  /**
   * Asks for a 6-digit email code. "code": a code was emailed; "password": a store-review
   * account, nothing was sent, sign in with `login` instead.
   */
  requestEmailCode: (email: string) => Promise<EmailCodeRequest>;
  /** Verifies the email code and signs in (the account is created on first sign-in). */
  verifyEmailCode: (email: string, code: string, jurisdictionId?: number, languageIds?: number[]) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  setSelectedLicenceCategoryId: (licenceCategoryId: number | null) => void;
  refreshUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      selectedLicenceCategoryId: null,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const response = await api.post<ApiResponse<AuthResponse>>('/api/v1/auth/login', {
            email,
            password,
          });

          const authData = response.data.data;
          apiClient.setTokens(authData.accessToken, authData.refreshToken);
          
          const user: User = {
            id: authData.userId,
            email: authData.email,
            fullName: authData.fullName,
            role: authData.role,
            emailVerified: authData.emailVerified,
            activeJurisdictionId: authData.activeJurisdiction?.id ?? authData.activeJurisdictionId,
            activeJurisdiction: authData.activeJurisdiction ? {
              id: authData.activeJurisdiction.id,
              code: authData.activeJurisdiction.code,
              name: authData.activeJurisdiction.name,
              countryCode: authData.activeJurisdiction.country?.code ?? '',
              country: authData.activeJurisdiction.country,
            } : undefined,
            userLanguages: authData.userLanguages,
            createdAt: new Date().toISOString(),
          };
          
          set({ user, isAuthenticated: true, isLoading: false, selectedLicenceCategoryId: null });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      register: async (email: string, password: string, fullName?: string, jurisdictionId?: number, languageIds?: number[]) => {
        set({ isLoading: true });
        try {
          const response = await api.post<ApiResponse<AuthResponse>>('/api/v1/auth/register', {
            email,
            password,
            fullName,
            jurisdictionId,
            languageIds,
          });

          const authData = response.data.data;
          apiClient.setTokens(authData.accessToken, authData.refreshToken);
          
          const user: User = {
            id: authData.userId,
            email: authData.email,
            fullName: authData.fullName,
            role: authData.role,
            emailVerified: authData.emailVerified,
            activeJurisdictionId: authData.activeJurisdiction?.id ?? authData.activeJurisdictionId,
            activeJurisdiction: authData.activeJurisdiction ? {
              id: authData.activeJurisdiction.id,
              code: authData.activeJurisdiction.code,
              name: authData.activeJurisdiction.name,
              countryCode: authData.activeJurisdiction.country?.code ?? '',
              country: authData.activeJurisdiction.country,
            } : undefined,
            userLanguages: authData.userLanguages,
            createdAt: new Date().toISOString(),
          };
          
          set({ user, isAuthenticated: true, isLoading: false, selectedLicenceCategoryId: null });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      requestPhoneOtp: async (phoneNumber: string) => {
        const response = await api.post<ApiResponse<{ resendCooldownSeconds?: number }>>(
          '/api/v1/auth/phone/request-otp',
          { phoneNumber },
        );
        return response.data.data?.resendCooldownSeconds ?? 60;
      },

      phoneLogin: async (phoneNumber: string, otp: string) => {
        set({ isLoading: true });
        try {
          const response = await api.post<ApiResponse<AuthResponse>>('/api/v1/auth/phone/verify-otp', {
            phoneNumber,
            otp,
          });
          const authData = response.data.data;
          apiClient.setTokens(authData.accessToken, authData.refreshToken);
          const user: User = {
            id: authData.userId,
            email: authData.email,
            fullName: authData.fullName,
            role: authData.role,
            emailVerified: authData.emailVerified,
            activeJurisdictionId: authData.activeJurisdiction?.id ?? authData.activeJurisdictionId,
            activeJurisdiction: authData.activeJurisdiction ? {
              id: authData.activeJurisdiction.id,
              code: authData.activeJurisdiction.code,
              name: authData.activeJurisdiction.name,
              countryCode: authData.activeJurisdiction.country?.code ?? '',
              country: authData.activeJurisdiction.country,
            } : undefined,
            userLanguages: authData.userLanguages,
            createdAt: new Date().toISOString(),
          };
          set({ user, isAuthenticated: true, isLoading: false, selectedLicenceCategoryId: null });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      requestEmailCode: async (email: string) => {
        const response = await api.post<ApiResponse<Partial<EmailCodeRequest>>>(
          '/api/v1/auth/email/request-code',
          { email },
        );
        const data = response.data.data;
        return {
          method: data?.method === 'password' ? 'password' : 'code',
          resendCooldownSeconds: data?.resendCooldownSeconds ?? 60,
        };
      },

      verifyEmailCode: async (email: string, code: string, jurisdictionId?: number, languageIds?: number[]) => {
        set({ isLoading: true });
        try {
          const response = await api.post<ApiResponse<AuthResponse>>('/api/v1/auth/email/verify-code', {
            email,
            code,
            jurisdictionId,
            languageIds,
          });
          const authData = response.data.data;
          apiClient.setTokens(authData.accessToken, authData.refreshToken);
          const user: User = {
            id: authData.userId,
            email: authData.email,
            fullName: authData.fullName,
            role: authData.role,
            emailVerified: authData.emailVerified,
            activeJurisdictionId: authData.activeJurisdiction?.id ?? authData.activeJurisdictionId,
            activeJurisdiction: authData.activeJurisdiction ? {
              id: authData.activeJurisdiction.id,
              code: authData.activeJurisdiction.code,
              name: authData.activeJurisdiction.name,
              countryCode: authData.activeJurisdiction.country?.code ?? '',
              country: authData.activeJurisdiction.country,
            } : undefined,
            userLanguages: authData.userLanguages,
            createdAt: new Date().toISOString(),
          };
          set({ user, isAuthenticated: true, isLoading: false, selectedLicenceCategoryId: null });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      googleLogin: async (idToken: string, jurisdictionId?: number, languageIds?: number[]) => {
        set({ isLoading: true });
        try {
          const response = await api.post<ApiResponse<AuthResponse>>('/api/v1/auth/google', {
            idToken,
            jurisdictionId,
            languageIds,
          });

          const authData = response.data.data;
          apiClient.setTokens(authData.accessToken, authData.refreshToken);
          
          const user: User = {
            id: authData.userId,
            email: authData.email,
            fullName: authData.fullName,
            role: authData.role,
            emailVerified: authData.emailVerified,
            activeJurisdictionId: authData.activeJurisdiction?.id ?? authData.activeJurisdictionId,
            activeJurisdiction: authData.activeJurisdiction ? {
              id: authData.activeJurisdiction.id,
              code: authData.activeJurisdiction.code,
              name: authData.activeJurisdiction.name,
              countryCode: authData.activeJurisdiction.country?.code ?? '',
              country: authData.activeJurisdiction.country,
            } : undefined,
            userLanguages: authData.userLanguages,
            createdAt: new Date().toISOString(),
          };
          
          set({ user, isAuthenticated: true, isLoading: false, selectedLicenceCategoryId: null });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        try {
          await apiClient.revokeSession();
        } finally {
          apiClient.logout();
          set({ user: null, isAuthenticated: false, selectedLicenceCategoryId: null });
        }
      },

      setUser: (user: User | null) => {
        // Compute activeJurisdictionId from activeJurisdiction.id if not present
        if (user && !user.activeJurisdictionId && user.activeJurisdiction?.id) {
          user.activeJurisdictionId = user.activeJurisdiction.id;
        }
        set({ user, isAuthenticated: !!user });
      },

      setSelectedLicenceCategoryId: (licenceCategoryId: number | null) => {
        set({ selectedLicenceCategoryId: licenceCategoryId });
      },

      refreshUser: async () => {
        try {
          const response = await api.get<ApiResponse<User>>('/api/v1/users/me');
          const userData = response.data.data;
          
          // Map the response to User type
          const user: User = {
            id: userData.id,
            email: userData.email,
            fullName: userData.fullName,
            role: userData.role,
            emailVerified: userData.emailVerified,
            activeJurisdictionId: userData.activeJurisdiction?.id,
            activeJurisdiction: userData.activeJurisdiction ? {
              id: userData.activeJurisdiction.id,
              code: userData.activeJurisdiction.code,
              name: userData.activeJurisdiction.name,
              countryCode: userData.activeJurisdiction.country?.code ?? '',
              country: userData.activeJurisdiction.country,
            } : undefined,
            userLanguages: userData.userLanguages,
            subscription: userData.subscription,
            createdAt: userData.createdAt,
            updatedAt: userData.updatedAt,
          };
          
          set({ user, isAuthenticated: true });
        } catch (error) {
          // Only a refusal means signed out. A network error, 429 or 5xx keeps the cached user, so a
          // blip doesn't push the backoffice to the login page.
          const status = (error as AxiosError)?.response?.status;
          if (status === 401 || status === 403) {
            set({ user: null, isAuthenticated: false });
          }
          throw error;
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        selectedLicenceCategoryId: state.selectedLicenceCategoryId,
      }),
      onRehydrateStorage: () => (state) => {
        // After rehydration, if user exists but userLanguages is missing, refresh user data
        if (state?.user && (!state.user.userLanguages || state.user.userLanguages.length === 0)) {
          state.refreshUser()
            .then(() => {
            })
            .catch((err) => {
              console.error('Failed to refresh user on rehydration:', err);
            });
        } else {
        }
      },
    }
  )
);
