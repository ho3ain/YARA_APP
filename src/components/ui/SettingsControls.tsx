import React, { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  View,
  type ViewStyle,
} from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { AppIcon, type IconName } from "./AppIcon";
import { AppText } from "./AppText";
import { Card } from "./Card";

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
    borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border.secondary,
    opacity: disabled ? 0.55 : 1,
  };

  if (!onPress) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [style, pressed ? { opacity: 0.7 } : null]}
    >
      {children}
    </Pressable>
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
          variant="bodySm"
          color="secondary"
          style={{
            marginHorizontal: theme.spacing[4],
            marginBottom: theme.spacing[8],
            fontWeight: theme.typography.body.sm.fontWeight,
          }}
          align="right"
        >
          {title}
        </AppText>
      ) : null}
      <Card variant="default" padding="none">
        <View>{children}</View>
      </Card>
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
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {icon ? (
          <View style={{ width: 32, alignItems: "center", marginEnd: theme.spacing[8] }}>
            <AppIcon name={icon} size={theme.icons.md} color={color} />
          </View>
        ) : null}

        <View style={{ flex: 1 }}>
          <AppText variant="bodyMd" style={{ color }} align="right">
            {label}
          </AppText>
          {hint ? (
            <AppText variant="captionMd" color="tertiary" style={{ marginTop: 2 }} align="right">
              {hint}
            </AppText>
          ) : null}
        </View>

        {value || badge ? (
          <View style={{ marginStart: theme.spacing[8], alignItems: "flex-end" }}>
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
                  paddingVertical: 2,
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
          <View style={{ marginStart: theme.spacing[8] }}>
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
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1, marginEnd: theme.spacing[12] }}>
          <AppText variant="bodyMd" align="right">
            {label}
          </AppText>
          {hint ? (
            <AppText variant="captionMd" color="tertiary" style={{ marginTop: 2 }} align="right">
              {hint}
            </AppText>
          ) : null}
          {disabled && disabledReason ? (
            <AppText
              variant="captionMd"
              style={{ marginTop: 4, color: theme.colors.status.warning }}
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
          onValueChange={onValueChange}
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

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.45)",
            alignItems: "center",
            justifyContent: "center",
            padding: theme.spacing[24],
          }}
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              backgroundColor: theme.colors.background.primary,
              borderRadius: theme.radius.lg,
              paddingVertical: theme.spacing[12],
            }}
          >
            <AppText
              variant="headingSm"
              style={{ paddingHorizontal: theme.spacing[16], paddingBottom: theme.spacing[8] }}
              align="right"
            >
              {label}
            </AppText>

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
          </Pressable>
        </Pressable>
      </Modal>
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
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1, marginEnd: theme.spacing[12] }}>
          <AppText variant="bodyMd" align="right">
            {label}
          </AppText>
          <AppText variant="captionMd" style={{ marginTop: 2, color }} align="right">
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
      <AppText variant="captionMd" style={{ color: ink, lineHeight: 20 }} align="right">
        {children}
      </AppText>
    </View>
  );
}

export type { AppTheme };
