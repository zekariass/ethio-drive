import { Image } from "react-native";

const TILE = require("../../../assets/logo-tile.png");

/** The ZEY Drive logo on its navy tile, with rounded corners like an app icon. Decorative: the name is always next to it. */
export function BrandLogo({ size = 64 }: { size?: number }) {
  return (
    <Image
      source={TILE}
      style={{ width: size, height: size, borderRadius: size * 0.24 }}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}
