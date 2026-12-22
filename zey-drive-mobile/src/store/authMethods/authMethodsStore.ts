import { create } from "zustand";
import { storage } from "@/utils/storage";
import { fetchAuthMethods } from "@/services/auth/authService";

/** Sign-in methods the server allows (GET /v1/auth/methods). */
export interface AuthMethods {
  phone: boolean;
  google: boolean;
  apple: boolean;
  /** Old learner email + password sign-up / sign-in. */
  email: boolean;
  /** Email + 6-digit code sign-in (store-review accounts use their password). */
  emailCode: boolean;
  /** Use the app without an account. Off: sign-in is required before the app opens. */
  guest: boolean;
}

/**
 * Used until the server has answered once; the server's answer (cached) takes over as soon
 * as it arrives. Guest access is off, so signing in is required to use the app.
 */
export const DEFAULT_AUTH_METHODS: AuthMethods = {
  phone: true,
  google: true,
  apple: true,
  email: false,
  emailCode: false,
  guest: false,
};

interface AuthMethodsState {
  methods: AuthMethods;
  /** Cache read (or server answered): the startup flow may decide guest vs sign-in. */
  isLoaded: boolean;
  /** Load the cached answer, then refresh from the server (never throws). */
  load: () => Promise<void>;
  refresh: () => Promise<void>;
  /** The server refused guest access (403): stop offering it right away. */
  markGuestDisabled: () => Promise<void>;
}

function normalise(raw: Partial<AuthMethods> | null | undefined): AuthMethods {
  return {
    phone: raw?.phone ?? DEFAULT_AUTH_METHODS.phone,
    google: raw?.google ?? DEFAULT_AUTH_METHODS.google,
    apple: raw?.apple ?? DEFAULT_AUTH_METHODS.apple,
    email: raw?.email ?? DEFAULT_AUTH_METHODS.email,
    emailCode: raw?.emailCode ?? DEFAULT_AUTH_METHODS.emailCode,
    guest: raw?.guest ?? DEFAULT_AUTH_METHODS.guest,
  };
}

async function save(methods: AuthMethods) {
  try {
    await storage.setItem(storage.KEYS.AUTH_METHODS, JSON.stringify(methods));
  } catch {
    // cache only
  }
}

export const useAuthMethodsStore = create<AuthMethodsState>()((set, get) => ({
  methods: DEFAULT_AUTH_METHODS,
  isLoaded: false,

  load: async () => {
    let cached = false;
    try {
      const raw = await storage.getItem(storage.KEYS.AUTH_METHODS);
      if (raw) {
        set({ methods: normalise(JSON.parse(raw)), isLoaded: true });
        cached = true;
      }
    } catch {
      // ignore a bad cache
    }
    // First launch: wait for the server (short timeout) so a disabled guest mode is respected.
    await Promise.race([get().refresh(), new Promise((r) => setTimeout(r, cached ? 0 : 6000))]);
    if (!get().isLoaded) set({ isLoaded: true });
  },

  refresh: async () => {
    try {
      const methods = normalise(await fetchAuthMethods());
      set({ methods, isLoaded: true });
      await save(methods);
    } catch {
      // offline or old server: keep the cached / default methods
    }
  },

  markGuestDisabled: async () => {
    const methods = { ...get().methods, guest: false };
    set({ methods, isLoaded: true });
    await save(methods);
  },
}));
