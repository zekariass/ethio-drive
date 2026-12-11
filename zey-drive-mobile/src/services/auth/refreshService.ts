import axios from "axios";
import { ENV } from "@/config";
import type { ApiResponse } from "@/types";
import type { AuthResponse, RefreshTokenRequest } from "@/types/auth";

const AUTH_BASE = "/v1/auth";

/**
 * Dedicated axios instance for refresh calls.
 * Does NOT import apiClient to avoid circular dependency
 * (api/client.ts → refreshService → api/client.ts).
 * No interceptors — prevents infinite refresh loops.
 */
const refreshClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

/** Refresh tokens using the backend refresh endpoint. */
export async function refreshTokens(
  refreshToken: string,
): Promise<AuthResponse> {
  const body: RefreshTokenRequest = { refreshToken };
  const response = await refreshClient.post<ApiResponse<AuthResponse>>(
    `${AUTH_BASE}/refresh`,
    body,
  );

  if (!response.data.data) {
    throw new Error("Token refresh returned empty data");
  }

  return response.data.data;
}
