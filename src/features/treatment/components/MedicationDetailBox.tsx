import React from "react";
import { View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";

type MedicationDetailBoxProps = {
  icon: React.ComponentProps<typeof AppIcon>["name"];
  /** Optional custom medication glyph; other cards continue to use AppIcon. */
  iconNode?: React.ReactNode;
  iconBackgroundColor?: string;
  iconColor?: string;
  iconSize?: number;
  title: string;
  subtitle?: string;
  badgeText?: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  titleTestID?: string;
  box1Recipient?: string;
  box1IntakeAdvice?: string;
};

/**
 * A physical 12-column grid, independent of the app/device writing direction.
 * The icon occupies the three columns on the right; all copy occupies the
 * remaining nine columns. Spacing is inside the columns, not between them,
 * so the two widths always add up to the available card width.
 */
export function MedicationDetailBox({
  icon,
  iconNode,
  iconBackgroundColor,
  iconColor,
  iconSize,
  title,
  subtitle,
  badgeText,
  onPress,
  disabled = false,
  testID,
  titleTestID,
  box1Recipient,
  box1IntakeAdvice,
}: MedicationDetailBoxProps) {
  const theme = useAppTheme();
  const accessibilityLabel = [
    title,
    box1Recipient,
    badgeText,
    box1IntakeAdvice,
    subtitle,
  ]
    .filter(Boolean)
    .join("، ");

  const badge = (text: string, name: string) => (
    <View
      testID={testID ? `${testID}-${name}-badge` : undefined}
      style={{
        alignSelf: "flex-end",
        maxWidth: "100%",
        backgroundColor: theme.colors.action.primaryFaint,
        borderRadius: theme.radius.md,
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: theme.spacing.xs,
      }}
    >
      <AppText
        variant="captionMd"
        align="right"
        style={{ color: theme.colors.action.primary, writingDirection: "rtl" }}
      >
        {text}
      </AppText>
    </View>
  );

  return (
    <Card
      variant="default"
      padding="none"
      interactive={Boolean(onPress)}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityLabel={onPress ? accessibilityLabel : undefined}
      accessibilityHint={
        onPress
          ? disabled
            ? "در این وضعیت امکان ویرایش وجود ندارد."
            : "برای مشاهده و ویرایش باز کنید."
          : undefined
      }
      style={{
        marginBottom: theme.spacing.sm,
        borderWidth: theme.borders.thin,
        borderColor: theme.colors.border.secondary,
        // A disabled action should not dim medically relevant text.
        ...(disabled ? { opacity: 1 } : {}),
      }}
    >
      <View
        testID={testID ? `${testID}-grid` : undefined}
        style={{
          // row-reverse is relative to direction. Pinning LTR here makes the
          // first child physically right even when the surrounding app is RTL.
          direction: "ltr",
          flexDirection: "row-reverse",
          alignItems: "stretch",
          width: "100%",
        }}
      >
        <View
          testID={testID ? `${testID}-icon-column` : undefined}
          style={{
            width: "25%",
            minWidth: 0,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: theme.spacing.xs,
            paddingVertical: theme.spacing.lg,
          }}
        >
          {iconBackgroundColor ? (
            <View
              testID={testID ? `${testID}-icon-circle` : undefined}
              style={{
                width: theme.spacing[48],
                height: theme.spacing[48],
                borderRadius: theme.radius.pill,
                backgroundColor: iconBackgroundColor,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {iconNode ?? (
                <AppIcon
                  name={icon}
                  size={iconSize ?? theme.icons.lg}
                  color={iconColor ?? theme.colors.action.primary}
                />
              )}
            </View>
          ) : (
            iconNode ?? (
              <AppIcon
                name={icon}
                size={iconSize ?? theme.icons.lg}
                color={iconColor ?? theme.colors.action.primary}
              />
            )
          )}
        </View>

        <View
          testID={testID ? `${testID}-text-column` : undefined}
          style={{
            width: "75%",
            minWidth: 0,
            alignItems: "stretch",
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.lg,
            gap: theme.spacing.sm,
          }}
        >
          <AppText
            testID={titleTestID}
            variant="bodyMd"
            weight="semibold"
            color="primary"
            align="right"
            style={{ width: "100%", writingDirection: "rtl" }}
          >
            {title}
          </AppText>

          {box1Recipient ? badge(box1Recipient, "recipient") : null}
          {badgeText ? badge(badgeText, "detail") : null}

          {box1IntakeAdvice ? (
            <AppText
              variant="bodySm"
              color="secondary"
              align="right"
              style={{ width: "100%", writingDirection: "rtl" }}
            >
              {box1IntakeAdvice}
            </AppText>
          ) : null}
          {subtitle ? (
            <AppText
              variant="bodySm"
              color="secondary"
              align="right"
              style={{ width: "100%", writingDirection: "rtl" }}
            >
              {subtitle}
            </AppText>
          ) : null}
          {disabled ? (
            <AppText
              variant="bodySm"
              color="secondary"
              align="right"
              style={{ width: "100%", writingDirection: "rtl" }}
            >
              در این وضعیت امکان ویرایش وجود ندارد.
            </AppText>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
