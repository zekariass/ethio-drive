import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react-native";
import { Button } from "@/components/ui";

interface RetryButtonProps {
  onRetry: () => void;
  label?: string;
}

/** Retry button used across error states. */
export function RetryButton({ onRetry, label }: RetryButtonProps) {
  const { t } = useTranslation();
  return (
    <View className="mt-6">
      <Button title={label ?? t("common.retry")} icon={RefreshCw} onPress={onRetry} fullWidth={false} />
    </View>
  );
}
