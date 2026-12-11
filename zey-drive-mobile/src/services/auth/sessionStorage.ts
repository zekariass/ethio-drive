import { appStorage } from "@/utils/appStorage";
import type { SessionMetadata, UserType } from "@/types/auth";

/** Read session metadata from AsyncStorage */
async function getSessionMetadata(): Promise<SessionMetadata | null> {
  try {
    const raw = await appStorage.getItem(appStorage.KEYS.SESSION_METADATA);
    if (!raw) return null;
    return JSON.parse(raw) as SessionMetadata;
  } catch {
    return null;
  }
}

/** Save session metadata to AsyncStorage */
async function setSessionMetadata(metadata: SessionMetadata): Promise<void> {
  await appStorage.setItem(
    appStorage.KEYS.SESSION_METADATA,
    JSON.stringify(metadata),
  );
}

/** Clear session metadata from AsyncStorage */
async function clearSessionMetadata(): Promise<void> {
  await appStorage.removeItem(appStorage.KEYS.SESSION_METADATA);
}

/** Check if a session exists with the given userType */
async function hasSession(userType?: UserType): Promise<boolean> {
  const metadata = await getSessionMetadata();
  if (!metadata) return false;
  if (userType) return metadata.userType === userType;
  return true;
}

export const sessionStorage = {
  getSessionMetadata,
  setSessionMetadata,
  clearSessionMetadata,
  hasSession,
} as const;
