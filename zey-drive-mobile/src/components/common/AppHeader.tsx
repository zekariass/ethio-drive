import { Header } from "@/components/ui";

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightElement?: React.ReactNode;
}

/** Legacy adapter over `ui/Header`. */
export function AppHeader({ title, subtitle, onBack, rightElement }: AppHeaderProps) {
  return <Header title={title} subtitle={subtitle} onBack={onBack} right={rightElement} />;
}
