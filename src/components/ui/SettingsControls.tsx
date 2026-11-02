import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { Dialog } from "@/src/components/ui/Dialog";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { AppIcon, type IconName } from "./AppIcon";
import { AppText } from "./AppText";

/**
 * Shared settings rows. Their physical layout is intentionally fixed: controls
 * and destination icons are on the left, Persian labels and disclosures on the
 * right, whether or not the OS itself is in RTL mode. Important limitations and
 * security/consent explanations belong in visible group footers or notes rather
 * than decorative row subtitles; hints are also available to screen readers.
 */
type RowShellProps = {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  last?: boolean;
  switchRow?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityValue?: string;
  accessibilityRole?: "button" | "link";
};

function RowShell({
  children,
  onPress,
  disabled,
  last,
  switchRow,
  accessibilityLabel,
  accessibilityHint,
  accessibilityValue,
  accessibilityRole = "button",
}: RowShellProps) {
  const theme = useAppTheme();
  const style: ViewStyle = {
    direction: "ltr",
    minHeight: theme.accessibility.touchTarget,
    paddingVertical: switchRow ? 0 : theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  };

  const content = (
    <>
      {children}
      {!last ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 0,
            left: theme.spacing["4xl"],
            right: theme.spacing.lg,
            height: StyleSheet.hairlineWidth,
            backgroundColor: theme.colors.border.secondary,
          }}
        />
      ) : null}
    </>
  );

  if (!onPress) return <View style={style}>{content}</View>;

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityValue={accessibilityValue ? { text: accessibilityValue } : undefined}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        style,
        disabled ? { opacity: theme.motion.pressed.opacity } : null,
        pressed && !disabled ? { opacity: theme.motion.pressed.opacity } : null,
      ]}
    >
      {content}
    </Pressable>
  );
}

/** The same quiet, outlined surface used by the profile groups. */
export function SettingsSurface({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
  return (
    <View
      testID="settings-surface"
      style={[
        {
          borderRadius: theme.radius.lg,
          borderWidth: theme.borders.thin,
          borderColor: theme.colors.border.secondary,
          backgroundColor: theme.colors.background.surface,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SettingsGroup({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  return (
    <View style={{ marginBottom: theme.spacing[24] }}>
      {title ? (
        <AppText
          variant="labelSm"
          color="tertiary"
          style={{ marginHorizontal: theme.spacing[4], marginBottom: theme.spacing[8] }}
          align="right"
          accessibilityRole="header"
        >
          {title}
        </AppText>
      ) : null}
      <SettingsSurface>{children}</SettingsSurface>
      {footer ? (
        <View style={{ marginTop: theme.spacing[8], paddingHorizontal: theme.spacing[4] }}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

export function SettingsRow({
  icon,
  label,
  hint,
  value,
  badge,
  onPress,
  disabled,
  destructive,
  last,
  accessibilityRole,
}: {
  icon?: IconName;
  label: string;
  hint?: string;
  value?: string;
  badge?: string;
  onPress?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  last?: boolean;
  accessibilityRole?: "button" | "link";
}) {
  const theme = useAppTheme();
  const color = destructive ? theme.colors.status.error : theme.colors.text.primary;

  return (
    <RowShell
      onPress={onPress}
      disabled={disabled}
      last={last}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityValue={value ?? badge}
    >
      <View style={{ direction: "ltr", flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
        {onPress ? <AppIcon name="ChevronRight" size={theme.icons.sm} color={theme.colors.text.tertiary} /> : null}
        <AppText variant="bodySm" style={{ color, flex: 1 }} align="right">
          {label}
        </AppText>
        {value || badge ? (
          <View style={{ flexShrink: 1, maxWidth: "45%", alignItems: "flex-start" }}>
            {value ? <AppText variant="bodySm" color="secondary" align="right">{value}</AppText> : null}
            {badge ? (
              <View style={{ backgroundColor: theme.colors.action.primarySoft, borderRadius: theme.radius.sm, paddingHorizontal: theme.spacing[8], paddingVertical: theme.spacing.xxs, marginTop: value ? 2 : 0 }}>
                <AppText variant="captionMd" style={{ color: theme.colors.action.primary }} align="right">{badge}</AppText>
              </View>
            ) : null}
          </View>
        ) : null}
        {icon ? <AppIcon name={icon} size={theme.icons.md} color={destructive ? theme.colors.status.error : theme.colors.action.primary} /> : null}
      </View>
    </RowShell>
  );
}

export function SettingsSwitchRow({
  label,
  hint,
  value,
  onValueChange,
  disabled,
  disabledReason,
  last,
  testId,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  /** Also show important reasons in a visible group footer or note. */
  disabledReason?: string;
  last?: boolean;
  testId?: string;
}) {
  const theme = useAppTheme();
  const accessibilityHint = [disabled && disabledReason, hint].filter(Boolean).join(". ") || undefined;

  return (
    <RowShell last={last} switchRow>
      <View style={{ direction: "ltr", flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
        <AppText variant="bodySm" align="right" style={{ flex: 1 }}>{label}</AppText>
        <AnimatedSwitch
          testID={testId}
          label={label}
          accessibilityHint={accessibilityHint}
          value={value}
          disabled={disabled}
          onValueChange={onValueChange}
        />
      </View>
    </RowShell>
  );
}

export type Choice<T extends string | number> = {
  value: T;
  label: string;
  hint?: string;
};

export function SettingsSelectRow<T extends string | number>({
  icon,
  label,
  hint,
  value,
  options,
  onChange,
  disabled,
  disabledReason,
  last,
}: {
  icon?: IconName;
  label: string;
  hint?: string;
  value: T;
  options: Choice<T>[];
  onChange: (next: T) => void;
  disabled?: boolean;
  disabledReason?: string;
  last?: boolean;
}) {
  const theme = useAppTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <>
      <SettingsRow
        icon={icon}
        label={label}
        hint={[disabled && disabledReason, hint].filter(Boolean).join(". ") || undefined}
        value={selected?.label}
        onPress={() => setOpen(true)}
        disabled={disabled}
        last={last}
      />

      <Dialog visible={open} onClose={() => setOpen(false)} title={label}>
        {options.map((option, index) => {
          const active = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityHint={option.hint}
              accessibilityState={{ selected: active }}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              style={({ pressed }) => ({
                minHeight: theme.accessibility.touchTarget,
                paddingHorizontal: theme.spacing[16],
                paddingVertical: theme.spacing[12],
                direction: "ltr",
                flexDirection: "row-reverse",
                alignItems: "center",
                gap: theme.spacing.sm,
                backgroundColor: pressed ? theme.colors.background.secondary : "transparent",
                borderTopWidth: index === 0 ? StyleSheet.hairlineWidth : 0,
                borderTopColor: theme.colors.border.secondary,
              })}
            >
              {active ? <AppIcon name="Check" size={theme.icons.md} color={theme.colors.action.primary} /> : null}
              <View style={{ flex: 1 }}>
                <AppText variant="bodyMd" align="right">{option.label}</AppText>
                {option.hint ? <AppText variant="captionMd" color="tertiary" align="right">{option.hint}</AppText> : null}
              </View>
            </Pressable>
          );
        })}
      </Dialog>
    </>
  );
}

/** A fact the OS owns. Read-only by construction: no switch can grant it. */
export function SettingsStateRow({
  label,
  state,
  tone = "neutral",
  actionLabel,
  onAction,
  last,
}: {
  label: string;
  state: string;
  tone?: "neutral" | "ok" | "warn" | "bad";
  actionLabel?: string;
  onAction?: () => void;
  last?: boolean;
}) {
  const theme = useAppTheme();
  const color = {
    neutral: theme.colors.text.secondary,
    ok: theme.colors.status.successText,
    warn: theme.colors.status.warningText,
    bad: theme.colors.status.errorText,
  }[tone];

  return (
    <RowShell last={last}>
      <View style={{ direction: "ltr", flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
        <AppText variant="bodySm" align="right" style={{ flex: 1 }}>{label}</AppText>
        <View style={{ flexShrink: 1, maxWidth: "55%", alignItems: "flex-start" }}>
          <AppText variant="captionMd" style={{ color }} align="right">{state}</AppText>
          {actionLabel && onAction ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${actionLabel}، ${label}`}
              onPress={onAction}
              style={{ minHeight: theme.accessibility.touchTarget, justifyContent: "center" }}
            >
              <AppText variant="bodySm" style={{ color: theme.colors.action.primary }} align="right">{actionLabel}</AppText>
            </Pressable>
          ) : null}
        </View>
      </View>
    </RowShell>
  );
}

export function SettingsNote({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn";
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  const background = tone === "warn" ? theme.colors.status.warningSoft : theme.colors.status.infoSoft;
  const ink = tone === "warn" ? theme.colors.status.warning : theme.colors.status.info;

  return (
    <View style={{ backgroundColor: background, borderRadius: theme.radius.md, padding: theme.spacing[12], marginBottom: theme.spacing[16] }}>
      <AppText variant="captionMd" style={{ color: ink, lineHeight: theme.typography.caption.md.lineHeight }} align="right">
        {children}
      </AppText>
    </View>
  );
}

export type { AppTheme };
