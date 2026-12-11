import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** True after hydration on the client, false during SSR. Avoids setState-in-effect. */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false)
}
