import {
  Bike,
  Bus,
  BusFront,
  Car,
  CarTaxiFront,
  Droplet,
  Droplets,
  Layers,
  Truck,
  type LucideIcon,
} from "lucide-react-native";

/** Icon per licence category code (see zey-drive-content/licence-categories.yaml). */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  ALL: Layers,
  MOTO: Bike,
  AUTO: Car,
  TAXI1: CarTaxiFront,
  TAXI2: CarTaxiFront,
  PUBLIC1: Bus,
  PUBLIC2: BusFront,
  DRY1: Truck,
  DRY2: Truck,
  LIQUID1: Droplet,
  LIQUID2: Droplets,
};

/** Icon for a category code; unknown codes fall back to the car icon. */
export function licenceIcon(code: string): LucideIcon {
  return CATEGORY_ICONS[code] ?? Car;
}
