import { forwardRef, useRef, type ReactNode } from "react";
import { Linking, View, type TextInput as RNTextInput } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { CircleCheck, CircleX, Headset, Info, Mail, MessageSquareWarning, MessagesSquare, Send, UserCheck } from "lucide-react-native";
import {
  Button,
  Card,
  Header,
  Icon,
  IconTile,
  ListItem,
  Screen,
  SectionHeader,
  Text,
  TextInput,
  cn,
  type TextInputProps,
} from "@/components/ui";
import { useContactForm } from "@/hooks/useContactForm";
import { goToTab } from "@/navigation/helpers";
import type { AppNavigation } from "@/navigation/types";

const SUPPORT_EMAIL = "support@zeydrive.com";

export function HelpScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();

  const {
    isRegisteredUser,
    userEmail,
    userFullName,
    formData,
    errors,
    isSubmitting,
    submitStatus,
    errorMessage,
    handleChange,
    handleSubmit,
    returnToForm,
    resetForm,
    MAX_MESSAGE,
  } = useContactForm();

  const emailRef = useRef<RNTextInput>(null);
  const subjectRef = useRef<RNTextInput>(null);
  const messageRef = useRef<RNTextInput>(null);

  const goBack = () => navigation.goBack();
  const header = <Header title={t("help.title")} onBack={goBack} />;

  if (submitStatus === "success" || submitStatus === "error") {
    const success = submitStatus === "success";
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        <View className="flex-1 items-center justify-center pb-10">
          <View
            className={cn(
              "mb-5 h-20 w-20 items-center justify-center rounded-full",
              success ? "bg-success-tint dark:bg-success-tint-dark" : "bg-danger-tint dark:bg-danger-tint-dark",
            )}
          >
            <Icon icon={success ? CircleCheck : CircleX} size={40} tone={success ? "success" : "danger"} />
          </View>
          <Text variant="h2" align="center">
            {success ? t("help.messageSentTitle") : t("help.errorTitle")}
          </Text>
          <Text tone="muted" align="center" className="mt-2">
            {!success ? t("help.errorSubtitle") : isRegisteredUser ? t("help.messageSentBodyUser") : t("help.messageSentBody")}
          </Text>
          {!success && errorMessage ? (
            <Text variant="callout" tone="danger" align="center" className="mt-2">
              {errorMessage}
            </Text>
          ) : null}
          <View className="mt-8 w-full max-w-[400px] gap-3">
            {success ? (
              <>
                {isRegisteredUser ? (
                  <Button title={t("help.messages.title")} onPress={() => navigation.navigate("SupportMessages")} />
                ) : null}
                <Button title={t("help.backToHome")} variant={isRegisteredUser ? "secondary" : undefined} onPress={() => goToTab(navigation, "Home")} />
                <Button title={t("help.sendAnother")} variant="secondary" onPress={resetForm} />
              </>
            ) : (
              <>
                <Button title={t("help.tryAgain")} onPress={returnToForm} />
                <Button title={t("help.cancel")} variant="secondary" onPress={goBack} />
              </>
            )}
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      keyboard
      edges={["top", "bottom"]}
      header={header}
      scrollProps={{ keyboardDismissMode: "interactive" }}
    >
      <View className="w-full max-w-[680px] self-center">
        <View className="items-center pt-2">
          <IconTile icon={Headset} size={56} />
          <Text variant="h2" align="center" className="mt-4">
            {t("help.heroTitle")}
          </Text>
          <Text tone="muted" align="center" className="mt-1">
            {isRegisteredUser ? t("help.subtitleUser") : t("help.subtitleGuest")}
          </Text>
        </View>

        <Card padding="none" className="mt-6 overflow-hidden">
          {isRegisteredUser ? (
            <ListItem
              icon={MessagesSquare}
              title={t("help.messages.title")}
              onPress={() => navigation.navigate("SupportMessages")}
              divider
            />
          ) : null}
          <ListItem
            icon={MessageSquareWarning}
            title={t("report.link")}
            onPress={() => navigation.navigate("ReportProblem", { page: "Help" })}
            divider
          />
          <ListItem
            icon={Mail}
            title={t("help.emailUs")}
            subtitle={SUPPORT_EMAIL}
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {})}
          />
        </Card>

        <SectionHeader title={t("help.formTitle")} />

        {isRegisteredUser ? (
          <Card variant="tonal" className="mb-4 flex-row items-center gap-3">
            <IconTile icon={UserCheck} size={40} />
            <View className="flex-1">
              <Text variant="bodyStrong">{userFullName || userEmail || "–"}</Text>
              <Text variant="caption" tone="muted">
                {t("help.sendingAsRegisteredUser")}
              </Text>
            </View>
          </Card>
        ) : (
          <View className="mb-4 flex-row items-center gap-2 rounded-control bg-info-tint px-3 py-2.5 dark:bg-info-tint-dark">
            <Icon icon={Info} size={18} tone="primary" />
            <Text variant="callout" className="flex-1 text-info dark:text-info-dark">
              {t("help.guestReplyByEmail")}
            </Text>
          </View>
        )}

        <Card padding="lg" className="gap-4">
          {!isRegisteredUser ? (
            <>
              <ContactField
                label={t("help.name")}
                placeholder={t("help.namePlaceholder")}
                value={formData.guestName}
                onChangeText={(v) => handleChange("guestName", v)}
                error={errors.guestName}
                maxLength={255}
                autoComplete="name"
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
              />
              <ContactField
                ref={emailRef}
                label={t("help.email")}
                placeholder={t("help.emailPlaceholder")}
                value={formData.guestEmail}
                onChangeText={(v) => handleChange("guestEmail", v)}
                error={errors.guestEmail}
                maxLength={255}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => subjectRef.current?.focus()}
              />
            </>
          ) : null}

          <ContactField
            ref={subjectRef}
            label={t("help.subject")}
            placeholder={t("help.subjectPlaceholder")}
            value={formData.subject}
            onChangeText={(v) => handleChange("subject", v)}
            error={errors.subject}
            maxLength={255}
            returnKeyType="next"
            onSubmitEditing={() => messageRef.current?.focus()}
          />

          <ContactField
            ref={messageRef}
            label={t("help.message")}
            placeholder={t("help.messagePlaceholder")}
            value={formData.message}
            onChangeText={(v) => handleChange("message", v)}
            error={errors.message}
            maxLength={MAX_MESSAGE}
            multiline
            textAlignVertical="top"
            hint={`${formData.message.length.toLocaleString()} / ${MAX_MESSAGE.toLocaleString()}`}
          />

          <View className="gap-3 pt-2">
            <Button
              title={isSubmitting ? t("help.sending") : t("help.sendMessage")}
              icon={Send}
              loading={isSubmitting}
              onPress={handleSubmit}
            />
            <Button title={t("help.cancel")} variant="ghost" onPress={goBack} disabled={isSubmitting} />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

// ── Labelled input (label + 52dp field + error/hint line) ─────────────

interface ContactFieldProps extends TextInputProps {
  label: string;
  error?: string;
  /** Right-aligned helper under the field (e.g. character count). */
  hint?: ReactNode;
}

export const ContactField = forwardRef<RNTextInput, ContactFieldProps>(function ContactField(
  { label, error, hint, multiline, className, ...rest },
  ref,
) {
  return (
    <View>
      <Text variant="label" className="mb-1.5">
        {label}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        multiline={multiline}
        className={cn(
          "rounded-control border bg-surface px-4 dark:bg-surface-dark",
          multiline ? "min-h-[140px] py-3" : "min-h-[52px] py-3",
          error
            ? "border-danger dark:border-danger-dark"
            : "border-line focus:border-primary dark:border-line-dark dark:focus:border-primary-dark",
          className,
        )}
        {...rest}
      />
      {error || hint ? (
        <View className="mt-1 flex-row items-start gap-2">
          <Text variant="caption" tone="danger" className="flex-1">
            {error ?? ""}
          </Text>
          {hint ? (
            <Text variant="caption" tone="subtle">
              {hint}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});
