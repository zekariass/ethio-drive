import { useState, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/store/auth";
import { createGuestContact, createUserContact } from "@/api/contact";
import { isValidEmail } from "@/utils/validation";
import { extractAuthError } from "@/utils/validation";
import type {
  ContactFormData,
  ContactSubmitStatus,
} from "@/types/contact";

// ── Constants ───────────────────────────────────────────────────────

const MAX_NAME = 255;
const MAX_EMAIL = 255;
const MAX_SUBJECT = 255;
const MAX_MESSAGE = 5000;

// ── Hook ────────────────────────────────────────────────────────────

export function useContactForm() {
  const { t } = useTranslation();

  // Auth state
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuest = useAuthStore((s) => s.isGuest);
  const userId = useAuthStore((s) => s.userId);
  const email = useAuthStore((s) => s.email);
  const fullName = useAuthStore((s) => s.fullName);

  /** True when the user is a registered, signed-in (non-guest) user */
  const isRegisteredUser = isAuthenticated && !isGuest && !!userId;

  // ── Form state ──────────────────────────────────────────────────

  const [formData, setFormData] = useState<ContactFormData>({
    guestName: "",
    guestEmail: "",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ContactFormData, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<ContactSubmitStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  // Guard against double-submit
  const submittingRef = useRef(false);

  // ── Field change handler ────────────────────────────────────────

  const handleChange = useCallback(
    (field: keyof ContactFormData, value: string) => {
      setFormData((prev) => ({ ...prev, [field]: value }));
      // Clear the field's validation error as user types
      setErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    },
    [],
  );

  // ── Validation ──────────────────────────────────────────────────

  const validate = useCallback((): boolean => {
    const newErrors: Partial<Record<keyof ContactFormData, string>> = {};

    // Guest-only fields
    if (!isRegisteredUser) {
      const name = formData.guestName.trim();
      if (!name) {
        newErrors.guestName = t("help.validation.nameRequired");
      } else if (name.length > MAX_NAME) {
        newErrors.guestName = t("help.validation.nameTooLong");
      }

      const emailVal = formData.guestEmail.trim();
      if (!emailVal) {
        newErrors.guestEmail = t("help.validation.emailRequired");
      } else if (emailVal.length > MAX_EMAIL) {
        newErrors.guestEmail = t("help.validation.emailTooLong");
      } else if (!isValidEmail(emailVal)) {
        newErrors.guestEmail = t("help.validation.emailInvalid");
      }
    }

    // Common fields
    const subject = formData.subject.trim();
    if (!subject) {
      newErrors.subject = t("help.validation.subjectRequired");
    } else if (subject.length > MAX_SUBJECT) {
      newErrors.subject = t("help.validation.subjectTooLong");
    }

    const message = formData.message.trim();
    if (!message) {
      newErrors.message = t("help.validation.messageRequired");
    } else if (message.length > MAX_MESSAGE) {
      newErrors.message = t("help.validation.messageTooLong");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData, isRegisteredUser, t]);

  // ── Submit ──────────────────────────────────────────────────────

  const handleSubmit = useCallback(async () => {
    if (submittingRef.current) return;
    if (!validate()) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitStatus("idle");
    setErrorMessage("");

    try {
      if (isRegisteredUser) {
        await createUserContact({
          subject: formData.subject.trim(),
          message: formData.message.trim(),
        });
      } else {
        await createGuestContact({
          guestName: formData.guestName.trim(),
          guestEmail: formData.guestEmail.trim(),
          subject: formData.subject.trim(),
          message: formData.message.trim(),
        });
      }
      setSubmitStatus("success");
    } catch (err) {
      const msg = extractAuthError(err, t("help.errorTitle"));
      setErrorMessage(msg === "NETWORK_ERROR" ? t("common.noInternet") : t(msg));
      setSubmitStatus("error");
    } finally {
      setIsSubmitting(false);
      submittingRef.current = false;
    }
  }, [formData, isRegisteredUser, validate, t]);

  // ── Reset helpers ───────────────────────────────────────────────

  /** Return to form from error state — preserves entered data */
  const returnToForm = useCallback(() => {
    setSubmitStatus("idle");
    setErrorMessage("");
  }, []);

  /** Full reset — clears everything for "Send another" */
  const resetForm = useCallback(() => {
    setFormData({ guestName: "", guestEmail: "", subject: "", message: "" });
    setErrors({});
    setSubmitStatus("idle");
    setErrorMessage("");
  }, []);

  return {
    // Auth-derived
    isRegisteredUser,
    userEmail: email,
    userFullName: fullName,

    // Form state
    formData,
    errors,
    isSubmitting,
    submitStatus,
    errorMessage,

    // Actions
    handleChange,
    handleSubmit,
    returnToForm,
    resetForm,

    // Constants exposed for UI
    MAX_MESSAGE,
  };
}
