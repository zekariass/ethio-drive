import { LockOverlay } from "@/components/ui";
import type { BookSection } from "@/types/reading-material";
import { ContentBlockRenderer } from "./ContentBlockRenderer";

interface LockedSectionTeaserProps {
  section: BookSection;
  /** Reader font-size multiplier. */
  fontScale: number;
  /** Opens the paywall. */
  onUnlock: () => void;
}

/** Shows the first block of a locked section, dimmed, above the kit's single "Unlock" CTA. */
export function LockedSectionTeaser({ section, fontScale, onUnlock }: LockedSectionTeaserProps) {
  const teaser = section.blocks.find((b) => b.type === "paragraph") ?? section.blocks[0];
  return (
    <LockOverlay onUnlock={onUnlock} className="mt-2">
      {teaser ? <ContentBlockRenderer block={teaser} fontScale={fontScale} /> : null}
    </LockOverlay>
  );
}
