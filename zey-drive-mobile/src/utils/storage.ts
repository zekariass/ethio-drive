import * as SecureStore from "expo-secure-store";

const STORAGE_KEYS = {
  ACCESS_TOKEN: "access_token",
  REFRESH_TOKEN: "refresh_token",
  LANGUAGE: "language",
  JURISDICTION: "jurisdiction",
  AUTH_METHODS: "auth_methods",
} as const;

type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

async function getItem(key: StorageKey): Promise<string | null> {
  return SecureStore.getItemAsync(key);
}

async function setItem(key: StorageKey, value: string): Promise<void> {
  return SecureStore.setItemAsync(key, value);
}

async function removeItem(key: StorageKey): Promise<void> {
  return SecureStore.deleteItemAsync(key);
}

export const storage = {
  KEYS: STORAGE_KEYS,
  getItem,
  setItem,
  removeItem,
} as const;
