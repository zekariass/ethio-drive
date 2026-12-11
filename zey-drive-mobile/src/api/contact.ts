import axios from "axios";
import { ENV } from "@/config";
import { apiClient } from "./client";
import type { ApiResponse } from "@/types/api";
import type {
  ContactThread,
  GuestContactRequest,
  UserContactRequest,
} from "@/types/contact";

// ── Unauthenticated client for guest endpoints ─────────────────────
// Must NOT send Authorization header, even if a guest token exists.
const guestClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// ── Guest contact ───────────────────────────────────────────────────

/**
 * Create a guest contact thread.
 * POST /api/v1/guest/contact
 */
export async function createGuestContact(
  request: GuestContactRequest,
): Promise<ContactThread> {
  const response = await guestClient.post<ApiResponse<ContactThread>>(
    "/v1/guest/contact",
    request,
  );
  return response.data?.data ?? (response.data as unknown as ContactThread);
}

// ── Authenticated user contact ──────────────────────────────────────

/**
 * Create an authenticated user contact thread.
 * POST /api/v1/contact
 */
export async function createUserContact(
  request: UserContactRequest,
): Promise<ContactThread> {
  const response = await apiClient.post<ApiResponse<ContactThread>>(
    "/v1/contact",
    request,
  );
  return response.data?.data ?? (response.data as unknown as ContactThread);
}
