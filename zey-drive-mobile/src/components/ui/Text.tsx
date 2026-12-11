import { forwardRef } from "react";
import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type TextInputProps as RNTextInputProps,
  type TextProps as RNTextProps,
  type TextStyle,
} from "react-native";
import { cssInterop } from "nativewind";
import { fontFamilyForWeight, fonts, lineHeightFor } from "@/config/theme";
import { cn } from "./cn";

/*
 * Every piece of text in the app goes through this file so that it renders in
 * Noto Sans Ethiopic with Ge'ez-friendly line height.
 *
 * How it works: `FontText` is registered with NativeWind (`cssInterop`), so it
 * receives the resolved `style` for its className. It then maps fontWeight
 * onto the matching font file (custom fonts don't synthesise weights well on
 * Android) and adds a line height when none was set.
 */

const RN_DEFAULT_FONT_SIZE = 14;

function fontStyleFor(style: RNTextProps["style"]): TextStyle {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const extra: TextStyle = {};
  if (!flat.fontFamily) {
    extra.fontFamily = fontFamilyForWeight(flat.fontWeight);
    // The weight now lives in the font file; drop it so Android doesn't fake-bold.
    extra.fontWeight = "normal";
  }
  if (flat.lineHeight == null) {
    extra.lineHeight = lineHeightFor(flat.fontSize ?? RN_DEFAULT_FONT_SIZE);
  }
  return extra;
}

const FontText = forwardRef<RNText, RNTextProps>(function FontText({ style, ...rest }, ref) {
  return <RNText ref={ref} {...rest} style={[style, fontStyleFor(style)]} />;
});
cssInterop(FontText, { className: "style" });

const FontTextInput = forwardRef<RNTextInput, RNTextInputProps>(function FontTextInput(
  { style, ...rest },
  ref,
) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const extra: TextStyle = flat.fontFamily
    ? {}
    : { fontFamily: fontFamilyForWeight(flat.fontWeight), fontWeight: "normal" };
  return <RNTextInput ref={ref} {...rest} style={[style, extra]} />;
});
cssInterop(FontTextInput, { className: "style" });

// ── Variants ──────────────────────────────────────────────────────────

export const textVariants = {
  display: "text-4xl font-bold", // 34
  h1: "text-3xl font-bold", // 28
  h2: "text-2xl font-bold", // 22
  h3: "text-lg font-semibold", // 18
  body: "text-base", // 16
  bodyStrong: "text-base font-semibold",
  callout: "text-sm", // 14
  label: "text-sm font-semibold",
  caption: "text-xs", // 12
  captionStrong: "text-xs font-semibold",
} as const;

export const textTones = {
  default: "text-ink dark:text-ink-dark",
  muted: "text-muted dark:text-muted-dark",
  subtle: "text-subtle dark:text-subtle-dark",
  primary: "text-primary dark:text-primary-dark",
  accent: "text-accent-strong dark:text-accent-dark",
  danger: "text-danger dark:text-danger-dark",
  success: "text-success dark:text-success-dark",
  inverse: "text-white",
  inherit: "",
} as const;

export const textWeights = {
  regular: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
} as const;

const alignClasses = { left: "text-left", center: "text-center", right: "text-right" } as const;

export type TextVariant = keyof typeof textVariants;
export type TextTone = keyof typeof textTones;
export type TextWeight = keyof typeof textWeights;

export interface TextProps extends RNTextProps {
  /** Type-scale preset. When omitted, sizes come from className (default 16). */
  variant?: TextVariant;
  /** Colour role. When omitted, the default ink colour is used unless className sets a colour. */
  tone?: TextTone;
  /** Override the variant's weight. */
  weight?: TextWeight;
  align?: "left" | "center" | "right";
  className?: string;
}

const SIZE_CLASS = /(^|\s)text-(xs|sm|base|lg|xl|[2-9]xl)(\s|$)/;
const COLOR_CLASS = /(^|\s)(dark:)?text-(?!(xs|sm|base|lg|xl|[2-9]xl|left|center|right|justify)(\s|$))[a-z]/;

/**
 * App-wide Text. Drop-in replacement for React Native's Text.
 *
 * @example <Text variant="h2">ሰላም</Text>
 * @example <Text variant="caption" tone="muted">Updated today</Text>
 */
export const Text = forwardRef<RNText, TextProps>(function Text(
  { variant, tone, weight, align, className, ...rest },
  ref,
) {
  const cls = className ?? "";
  const classes = cn(
    variant ? textVariants[variant] : !SIZE_CLASS.test(cls) && "text-base",
    weight && textWeights[weight],
    tone ? textTones[tone] : !COLOR_CLASS.test(cls) && textTones.default,
    align && alignClasses[align],
    cls,
  );
  return <FontText ref={ref} className={classes} {...rest} />;
});

export interface TextInputProps extends RNTextInputProps {
  className?: string;
}

/** TextInput with the app font, theme colours and a default placeholder colour. */
export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { className, placeholderTextColor, ...rest },
  ref,
) {
  const cls = className ?? "";
  return (
    <FontTextInput
      ref={ref}
      placeholderTextColor={placeholderTextColor ?? "#94A3B8"}
      className={cn(
        !SIZE_CLASS.test(cls) && "text-base",
        !COLOR_CLASS.test(cls) && textTones.default,
        cls,
      )}
      {...rest}
    />
  );
});

export { fonts };
