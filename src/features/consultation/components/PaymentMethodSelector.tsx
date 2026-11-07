/**
 * Explicit payment-method choice (owner freeze §3 / §14).
 *
 * Options are built by `buildPaymentMethodOptions` from REAL entitlements and
 * the server price. An unavailable method is shown with its truthful reason
 * and CANNOT be selected; nothing is enabled on a guess.
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { PaymentMethod, PaymentMethodOption } from "../types";

type Props = {
  options: PaymentMethodOption[];
  selected: PaymentMethod | null;
  onSelect: (method: PaymentMethod) => void;
  disabled?: boolean;
};

export function PaymentMethodSelector({ options, selected, onSelect, disabled }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  return (
    <View style={styles.list} testID="payment-method-selector">
      {options.map((option) => {
        const isSelected = selected === option.method;
        const isDisabled = disabled || !option.available;
        return (
          <Card
            key={option.method}
            variant="outlined"
            padding="md"
            selected={isSelected}
            interactive={!isDisabled}
            disabled={isDisabled}
            onPress={isDisabled ? undefined : () => onSelect(option.method)}
            testID={`payment-method-${option.method}`}
            accessibilityState={{ disabled: isDisabled, selected: isSelected }}
            accessibilityRole="button"
            accessibilityLabel={option.label}
          >
            <View style={styles.head}>
              <AppIcon
                name={isSelected ? "CircleCheck" : "Circle"}
                size={theme.icons.sm}
                color={
                  isSelected
                    ? theme.colors.action.primary
                    : theme.colors.text.tertiary
                }
              />
              <AppText variant="bodyMd" weight="semibold" style={styles.title}>
                {option.label}
              </AppText>
            </View>
            <AppText variant="bodySm" color="secondary" style={styles.description}>
              {option.description}
            </AppText>
            {!option.available && option.unavailableReason ? (
              <AppText
                variant="captionMd"
                color="warning"
                style={styles.reason}
                testID={`payment-method-reason-${option.method}`}
              >
                {option.unavailableReason}
              </AppText>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    list: { gap: theme.spacing.sm },
    head: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    title: { flexShrink: 1, textAlign: "right" },
    description: { textAlign: "right", marginTop: theme.spacing.xs },
    reason: { textAlign: "right", marginTop: theme.spacing.xs },
  });
