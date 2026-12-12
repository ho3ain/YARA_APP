/**
 * AddCareRecipientMethodSheet — Modal bottom sheet presenting the two paths
 * for adding a care recipient:
 *   1. Local entry on this device (name, color, avatar persona).
 *   2. Online connection to another user via Care Network (6-digit code / QR).
 */

import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

export interface RecipientMethodOption {
  id: "local" | "connect";
  title: string;
  subtitle: string;
  badge?: string;
  icon: IconName;
}

const METHODS: RecipientMethodOption[] = [
  {
    id: "local",
    title: "افزودن فرد به صورت محلی",
    subtitle: "تنظیم نام مستعار، رنگ و آواتار روی همین دستگاه (آفلاین)",
    badge: "سریع و آفلاین",
    icon: "UserPlus",
  },
  {
    id: "connect",
    title: "اتصال به کاربر دیگر (شبکه مراقبت)",
    subtitle: "ارسال کد ۶ رقمی یا اسکن بارکد QR برای همگام‌سازی",
    badge: "همگام‌سازی آنلاین",
    icon: "QrCode",
  },
];

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelectLocal: () => void;
  onSelectConnect: () => void;
};

export function AddCareRecipientMethodSheet({
  visible,
  onClose,
  onSelectLocal,
  onSelectConnect,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const handleSelect = (id: "local" | "connect") => {
    onClose();
    if (id === "local") {
      onSelectLocal();
    } else {
      onSelectConnect();
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} showGrabber>
      <View style={styles.header}>
        <AppText variant="headingSm" weight="bold" align="center">
          افزودن فرد تحت مراقبت
        </AppText>
        <AppText
          variant="captionSm"
          color="secondary"
          align="center"
          style={{ marginTop: 4 }}
        >
          روش مورد نظر خود را برای افزودن دریافت‌کننده انتخاب کنید
        </AppText>
      </View>

      <View style={styles.group}>
        {METHODS.map((method, index) => (
          <View key={method.id}>
            {index > 0 ? <View style={styles.separator} /> : null}
            <Pressable
              onPress={() => handleSelect(method.id)}
              accessibilityRole="button"
              accessibilityLabel={method.title}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <View style={styles.iconChip}>
                <AppIcon
                  name={method.icon}
                  size={22}
                  color={theme.colors.action.primaryDark}
                />
              </View>
              <View style={styles.textCol}>
                <View style={styles.titleRow}>
                  <AppText variant="bodyMd" weight="bold" align="right">
                    {method.title}
                  </AppText>
                  {method.badge ? (
                    <View style={styles.badge}>
                      <AppText
                        variant="captionSm"
                        weight="bold"
                        style={styles.badgeText}
                      >
                        {method.badge}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <AppText variant="captionSm" color="secondary" align="right">
                  {method.subtitle}
                </AppText>
              </View>
              <AppIcon
                name="ChevronLeft"
                size={18}
                color={theme.colors.text.tertiary}
              />
            </Pressable>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    header: {
      paddingBottom: theme.spacing[16],
      paddingHorizontal: theme.spacing[16],
    },
    group: {
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.xl,
      overflow: "hidden",
      backgroundColor: theme.colors.background.surface,
      marginBottom: theme.spacing[16],
    },
    row: {
      minHeight: 70,
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[12],
    },
    iconChip: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: {
      flex: 1,
      gap: 3,
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: theme.spacing.sm,
    },
    badge: {
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    badgeText: {
      color: theme.colors.action.primaryDark,
      fontSize: 11,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginHorizontal: theme.spacing[16],
    },
  });
}
