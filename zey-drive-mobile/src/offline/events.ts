/**
 * Tiny change bus for the local databases. Writers call `notify(topic)`;
 * `useLocalQuery` re-runs queries that subscribed to that topic.
 */
export type DataTopic =
  | "content" // pack imported / swapped
  | "attempts"
  | "practice"
  | "mock"
  | "reading"
  | "bookmarks"
  | "flags"
  | "outbox"
  | "lease"
  | "meta";

type Listener = (topic: DataTopic) => void;

const listeners = new Set<Listener>();

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notify(...topics: DataTopic[]): void {
  for (const topic of topics) {
    for (const l of Array.from(listeners)) {
      try {
        l(topic);
      } catch (e) {
        if (__DEV__) console.warn("[offline] listener failed", e);
      }
    }
  }
}
