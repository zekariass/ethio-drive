/**
 * Copy text to the clipboard. expo-clipboard is a native module: a development client built before it was
 * added does not have it, and importing it there would throw. So it is loaded lazily and `canCopy` tells the
 * UI whether to offer a Copy button at all.
 */
type ClipboardModule = { setStringAsync: (text: string) => Promise<boolean> };

let mod: ClipboardModule | null | undefined;

function load(): ClipboardModule | null {
  if (mod === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require("expo-clipboard") as ClipboardModule;
    } catch {
      mod = null;
    }
  }
  return mod;
}

export function canCopy(): boolean {
  return load() !== null;
}

/** Resolves true when the text was copied. Never throws. */
export async function copyText(text: string): Promise<boolean> {
  const m = load();
  if (!m) return false;
  try {
    await m.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
