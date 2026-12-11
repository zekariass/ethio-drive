import { storage } from "@/utils/storage";

async function getAccessToken(): Promise<string | null> {
  return storage.getItem(storage.KEYS.ACCESS_TOKEN);
}

async function setAccessToken(token: string): Promise<void> {
  return storage.setItem(storage.KEYS.ACCESS_TOKEN, token);
}

async function getRefreshToken(): Promise<string | null> {
  return storage.getItem(storage.KEYS.REFRESH_TOKEN);
}

async function setRefreshToken(token: string): Promise<void> {
  return storage.setItem(storage.KEYS.REFRESH_TOKEN, token);
}

async function clearTokens(): Promise<void> {
  await Promise.all([
    storage.removeItem(storage.KEYS.ACCESS_TOKEN),
    storage.removeItem(storage.KEYS.REFRESH_TOKEN),
  ]);
}

async function hasAccessToken(): Promise<boolean> {
  const token = await getAccessToken();
  return token !== null && token.length > 0;
}

export const tokenService = {
  getAccessToken,
  setAccessToken,
  getRefreshToken,
  setRefreshToken,
  clearTokens,
  hasAccessToken,
} as const;
