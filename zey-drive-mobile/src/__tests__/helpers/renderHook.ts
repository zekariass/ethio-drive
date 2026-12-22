/**
 * Minimal renderHook/act for node-environment unit tests.
 *
 * Replaces @testing-library/react-hooks (unmaintained, built for React 17, and it
 * made a plain `npm ci` fail on its React types peer range). It uses
 * react-test-renderer, which the project already has, and supports what the tests
 * need: render a hook once and read `result.current`.
 */
import React from "react";

// react-test-renderer ships no bundled types here; keep the surface this small and typed by hand.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestRenderer = require("react-test-renderer") as {
  create(element: React.ReactElement): { unmount(): void };
  act(callback: () => void | Promise<void>): void | Promise<void>;
};

// Tell React that updates inside act() are expected (avoids "not wrapped in act" warnings).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export const act = TestRenderer.act;

export function renderHook<T>(callback: () => T): {
  result: { current: T };
  unmount: () => void;
} {
  const result = { current: undefined as unknown as T };

  function HookHost(): null {
    result.current = callback();
    return null;
  }

  let renderer!: { unmount(): void };
  TestRenderer.act(() => {
    renderer = TestRenderer.create(React.createElement(HookHost));
  });

  return { result, unmount: () => void TestRenderer.act(() => renderer.unmount()) };
}
