import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { BadgeCheck, Crown } from "lucide-react-native";
import { Avatar, Badge, Card, Text } from "@/components/ui";

interface IdentityCardProps {
  fullName: string | null;
  /** Email or phone shown under the name. */
  contact?: string | null;
  emailVerified?: boolean;
  createdAt?: string | null;
  isGuest: boolean;
  isPremium: boolean;
}

function memberSince(dateStr: string | null | undefined, locale: string): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  try {
    return d.toLocaleDateString(locale, { month: "short", year: "numeric" });
  } catch {
    return d.toISOString().slice(0, 7);
  }
}

/** Avatar, name, contact and plan badge at the top of Profile. */
export function IdentityCard({ fullName, contact, emailVerified, createdAt, isGuest, isPremium }: IdentityCardProps) {
  const { t, i18n } = useTranslation();
  const name = isGuest ? t("profile.guestName") : fullName || contact || t("profile.guestName");
  const since = memberSince(createdAt, i18n.language);

  return (
    <Card className="flex-row items-center gap-4">
      <Avatar name={isGuest ? null : name} size={56} />
      <View className="flex-1">
        <Text variant="h3" numberOfLines={1}>
          {name}
        </Text>
        {!isGuest && contact && contact !== name ? (
          <Text variant="callout" tone="muted" numberOfLines={1}>
            {contact}
          </Text>
        ) : null}
        <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
          {isGuest ? (
            <Badge label={t("profile.guestBadge")} />
          ) : isPremium ? (
            <Badge label={t("common.premium")} tone="accent" icon={Crown} />
          ) : (
            <Badge label={t("profile.freePlan")} tone="primary" />
          )}
          {!isGuest && emailVerified ? <Badge label={t("profile.identity.verified")} tone="success" icon={BadgeCheck} /> : null}
          {since ? (
            <Text variant="caption" tone="subtle">
              {t("profile.identity.memberSince", { date: since })}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
