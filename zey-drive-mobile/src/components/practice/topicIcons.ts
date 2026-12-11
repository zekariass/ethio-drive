import {
  Ban,
  BookOpen,
  Brain,
  CircleArrowUp,
  Gauge,
  HeartPulse,
  Info,
  Octagon,
  Scale,
  Signpost,
  TriangleAlert,
  UserCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react-native";

/** Lucide icon for a pack topic's `icon` name (CONTRACT §2 topics.yaml). */
const ICONS: Record<string, LucideIcon> = {
  signpost: Signpost,
  "triangle-alert": TriangleAlert,
  ban: Ban,
  "circle-arrow-up": CircleArrowUp,
  octagon: Octagon,
  info: Info,
  scale: Scale,
  gauge: Gauge,
  brain: Brain,
  "user-check": UserCheck,
  wrench: Wrench,
  "heart-pulse": HeartPulse,
};

export function topicIcon(name: string | null | undefined): LucideIcon {
  return (name && ICONS[name]) || BookOpen;
}
