import { Dialog } from "@/src/components/ui/Dialog";
import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Switch,
  View,
  type ViewStyle,
  type StyleProp,
} from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";
import type { AppTheme } from "@/src/theme/types";

import { AppIcon, type IconName } from "./AppIcon";
import { AppText } from "./AppText";

/**
 * The shared row vocabulary for every settings screen.
 *
 * One place, on purpose: six settings screens each rendering their own "label +
 * switch" markup is how a settings area ends up with four different paddings,
 * two accessibility heights and one screen whose switch is 38pt tall. These rows
 * are all at least `theme.accessibility.touchTarget` tall, which display presets
 * raise — so the senior/high-contrast modes apply to the settings app itself too.
 *
 * `disabledReason` is not decoration. A row the app cannot honour in this build
 * (biometric unlock with no native module, exact-alarm state Android does not
 * expose) stays visible, is not interactive, and says why. Hiding it would make
 * the product look feature-complete-but-missing; showing a live switch would make
 * it look broken the first time it did nothing.
 */

type RowShellProps = {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  last?: boolean;
};

function RowShell({ children, onPress, disabled, last }: RowShellProps) {
  const theme = useAppTheme();
  const minTarget = theme.accessibility.touchTarget as number;

  const style: ViewStyle = {
    minHeight: Math.max(minTarget, 52),
    paddingVertical: theme.spacing[12],
    paddingHorizontal: theme.spacing[16],
    opacity: disabled ? 0.55 : 1,
  };

  const content = <>{children}{!last ? <View pointerEvents="none" style={{ position: "absolute", bottom: 0, start: theme.spacing.lg, end: theme.spacing.lg, height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border.secondary }} /> : null}</>;
  if (!onPress) {
    return <View style={style}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [style, pressed ? { opacity: theme.motion.pressed.opacity } : null]}
    >
      {content}
    </Pressable>
  );
}

/** The same quiet, outlined surface used by the profile groups. */
export function SettingsSurface({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
  return <View testID="settings-surface" style={[{ borderRadius: theme.radius.lg, borderWidth: theme.borders.thin, borderColor: theme.colors.border.secondary, backgroundColor: theme.colors.background.surface, overflow: "hidden" }, style]}>{children}</View>;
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
          style={{
            marginHorizontal: theme.spacing[4],
            marginBottom: theme.spacing[8],
          }}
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
  destructive,
  last,
}: {
  icon?: IconName;
  label: string;
  hint?: string;
  value?: string;
  badge?: string;
  onPress?: () => void;
  destructive?: boolean;
  last?: boolean;
}) {
  const theme = useAppTheme();
  const color = destructive ? theme.colors.status.error : theme.colors.text.primary;

  return (
    <RowShell onPress={onPress} last={last}>
      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
        {icon ? (
          <View style={{ width: theme.spacing[40], height: theme.spacing[40], borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: destructive ? theme.colors.status.errorSoft : theme.colors.action.primaryFaint }}>
            <AppIcon name={icon} size={theme.icons.sm} color={destructive ? theme.colors.status.error : theme.colors.action.primary} />
          </View>
        ) : null}

        <View style={{ flex: 1 }}>
          <AppText variant="bodyMd" style={{ color }} align="right">
            {label}
          </AppText>
          {hint ? (
            <AppText variant="captionMd" color="tertiary" style={{ marginTop: theme.spacing.xxs }} align="right">
              {hint}
            </AppText>
          ) : null}
        </View>

        {value || badge ? (
          <View style={{ flexShrink: 1, alignItems: "flex-start" }}>
            {value ? (
              <AppText variant="bodySm" color="secondary" align="left">
                {value}
              </AppText>
            ) : null}
            {badge ? (
              <View
                style={{
                  backgroundColor: theme.colors.action.primarySoft,
                  borderRadius: theme.radius.sm,
                  paddingHorizontal: theme.spacing[8],
                  paddingVertical: theme.spacing.xxs,
                  marginTop: value ? 2 : 0,
                }}
              >
                <AppText variant="captionMd" style={{ color: theme.colors.action.primary }}>
                  {badge}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}

        {onPress ? (
          <View>
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
          </View>
        ) : null}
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
  disabledReason?: string;
  last?: boolean;
  /** Stable id for the control itself, so a test (and a screen reader script)
   *  targets the switch and not its label. */
  testId?: string;
}) {
  const theme = useAppTheme();

  return (
    <RowShell disabled={disabled} last={last}>
      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyMd" align="right">
            {label}
          </AppText>
          {hint ? (
            <AppText variant="captionMd" color="tertiary" style={{ marginTop: theme.spacing.xxs }} align="right">
              {hint}
            </AppText>
          ) : null}
          {disabled && disabledReason ? (
            <AppText
              variant="captionMd"
              style={{ marginTop: theme.spacing.xs, color: theme.colors.status.warning }}
              align="right"
            >
              {disabledReason}
            </AppText>
          ) : null}
        </View>

        <Switch
          testID={testId}
          accessibilityLabel={label}
          value={value}
          disabled={disabled}
          onValueChange={(next) => {
            // P2-16 — selection-class tactile feedback at the control
            // boundary (P2 §39). The layer enforces hapticsEnabled + safety.
            haptics.toggle();
            onValueChange(next);
          }}
          trackColor={{ false: theme.colors.border.primary, true: theme.colors.action.primary }}
          thumbColor={theme.colors.background.surface}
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
  label,
  hint,
  value,
  options,
  onChange,
  disabled,
  disabledReason,
  last,
}: {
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
        label={label}
        hint={hint ?? disabledReason}
        value={selected?.label}
        onPress={disabled ? undefined : () => setOpen(true)}
        last={last}
      />

      <Dialog visible={open} onClose={() => setOpen(false)} title={label}>

            {options.map((option, index) => {
              const active = option.value === value;
              return (
                <Pressable
                  key={String(option.value)}
                  accessibilityRole="button"
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => ({
                    minHeight: theme.accessibility.touchTarget as number,
                    paddingHorizontal: theme.spacing[16],
                    paddingVertical: theme.spacing[12],
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: pressed
                      ? theme.colors.background.secondary
                      : "transparent",
                    borderTopWidth: index === 0 ? StyleSheet.hairlineWidth : 0,
                    borderTopColor: theme.colors.border.secondary,
                  })}
                >
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyMd" align="right">
                      {option.label}
                    </AppText>
                    {option.hint ? (
                      <AppText variant="captionMd" color="tertiary" align="right">
                        {option.hint}
                      </AppText>
                    ) : null}
                  </View>
                  {active ? (
                    <AppIcon name="Check" size={theme.icons.md} color={theme.colors.action.primary} />
                  ) : null}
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
    ok: theme.colors.status.success,
    warn: theme.colors.status.warning,
    bad: theme.colors.status.error,
  }[tone];

  return (
    <RowShell last={last}>
      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyMd" align="right">
            {label}
          </AppText>
          <AppText variant="captionMd" style={{ marginTop: theme.spacing.xxs, color }} align="right">
            {state}
          </AppText>
        </View>
        {actionLabel && onAction ? (
          <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
            <AppText variant="bodySm" style={{ color: theme.colors.action.primary }} align="left">
              {actionLabel}
            </AppText>
          </Pressable>
        ) : null}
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
  const background =
    tone === "warn" ? theme.colors.status.warningSoft : theme.colors.status.infoSoft;
  const ink = tone === "warn" ? theme.colors.status.warning : theme.colors.status.info;

  return (
    <View
      style={{
        backgroundColor: background,
        borderRadius: theme.radius.md,
        padding: theme.spacing[12],
        marginBottom: theme.spacing[16],
      }}
    >
      <AppText variant="captionMd" style={{ color: ink, lineHeight: theme.typography.caption.md.lineHeight }} align="right">
        {children}
      </AppText>
    </View>
  );
}

export type { AppTheme };
