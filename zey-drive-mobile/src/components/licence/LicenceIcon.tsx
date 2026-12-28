import Svg, { Path } from "react-native-svg";
import { Layers } from "lucide-react-native";
import { ALL_LICENCES_CODE } from "@/offline";
import { VEHICLE_PATHS, VEHICLE_VIEW_BOX } from "./vehiclePaths";

export interface LicenceIconProps {
  code: string;
  /** Width; the drawing is three quarters as high. */
  size: number;
  color?: string;
}

/** Side view of the category's vehicle. "All" has no vehicle of its own; unknown codes show the car. */
export function LicenceIcon({ code, size, color = "#FFFFFF" }: LicenceIconProps) {
  if (code === ALL_LICENCES_CODE) return <Layers size={size * 0.75} color={color} strokeWidth={2.2} />;
  return (
    <Svg width={size} height={size * 0.75} viewBox={VEHICLE_VIEW_BOX}>
      <Path d={VEHICLE_PATHS[code] ?? VEHICLE_PATHS.AUTO} fill={color} />
    </Svg>
  );
}
