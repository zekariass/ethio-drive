import { useEffect, useState } from "react";
import NetInfo from "@react-native-community/netinfo";

export interface NetworkStatus {
  /** null while unknown (first render). */
  isOnline: boolean | null;
}

/**
 * Connectivity for the OfflineChip and offline-aware screens.
 * `isInternetReachable` can be null on Android at start; treat null as online.
 */
export function useNetworkStatus(): NetworkStatus {
  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = state.isConnected !== false && state.isInternetReachable !== false;
      setIsOnline(connected);
    });
    return unsubscribe;
  }, []);

  return { isOnline };
}
