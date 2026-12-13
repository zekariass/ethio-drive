import { View, useWindowDimensions } from "react-native";
import { MediaImage } from "./MediaImage";

export interface QuestionImageProps {
  mediaKey: string | null | undefined;
  alt?: string;
  zoomable?: boolean;
  /** widest the picture may be (default 280) */
  maxWidth?: number;
}

/**
 * The picture of a question (a sign or a figure), centred with a definite width.
 * The width is computed from the screen, never as a percentage of a shrink-to-fit
 * parent: that made the image grow to its pixel size and run off the right edge.
 */
export function QuestionImage({ mediaKey, alt, zoomable = true, maxWidth = 280 }: QuestionImageProps) {
  const { width: screenWidth } = useWindowDimensions();
  // leave the screen padding on both sides, and keep the picture at most ~70% of the width
  const cardWidth = Math.max(120, Math.min(maxWidth, screenWidth * 0.7));
  const padding = 8;
  return (
    <View style={{ alignSelf: "stretch", alignItems: "center" }}>
      <View
        style={{ width: cardWidth, padding }}
        className="overflow-hidden rounded-card bg-surface dark:bg-surface-dark"
      >
        {/* explicit pixel width: a "100%" width did not resolve inside this card */}
        <MediaImage mediaKey={mediaKey} alt={alt} zoomable={zoomable} width={cardWidth - padding * 2} />
      </View>
    </View>
  );
}
