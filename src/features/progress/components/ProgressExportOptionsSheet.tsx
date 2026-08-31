import React, { useMemo } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  visible: boolean;
  onClose: () => void;
  onPickPdf: () => void;
  onPickOnline: () => void;
};

type Option = {
  key: "pdf" | "online";
  icon: IconName;
  title: string;
  message: string;
  onPress: () => void;
};

/**
 * The export menu: exactly two ways to take the report out of the app.
 *
 * Deliberately a plain modal instead of a third destination — a PDF that is
 * emailed, and a read-only view behind a 6-digit code. Anything else (share
 * sheet, print, file save) would imply a delivery path the backend does not
 * have, and this app must never suggest a delivery that did not happen.
 */
export function ProgressExportOptionsSheet({ visible, onClose, onPickPdf, onPickOnline }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const options: Option[] = [
    {
      key: "pdf",
      icon: "FileDown",
      title: "گزارش PDF (ارسال با ایمیل)",
      message: "یک ماه کامل، با چیدمان فعلی شما، به ایمیل انتخابی ارسال می‌شود.",
      onPress: onPickPdf,
    },
    {
      key: "online",
      icon: "Share2",
      title: "مشاهده آنلاین (کد ۶ رقمی)",
      message: "کدی یک‌بارمصرف و زمان‌دار ساخته می‌شود؛ آن را در اپلیکیشن طرف مقابل وارد می‌کنند.",
      onPress: onPickOnline,
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button">
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <AppText variant="headingSm">خروجی گرفتن از پیشرفت</AppText>
          <AppText variant="captionMd" color="secondary">
            دو راه دارید؛ هر دو فقط برای افرادی است که به آن‌ها دسترسی دارید.
          </AppText>

          <View style={styles.options}>
            {options.map((option) => (
              <Pressable
                key={option.key}
                onPress={() => {
                  onClose();
                  option.onPress();
                }}
                accessibilityRole="menuitem"
                accessibilityLabel={`${option.title}. ${option.message}`}
                style={({ pressed }) => [
                  styles.option,
                  { borderColor: theme.colors.border.secondary },
                  pressed && styles.optionPressed,
                ]}
              >
                <View style={[styles.optionIcon, { backgroundColor: theme.colors.action.primarySoft }]}>
                  <AppIcon
                    name={option.icon}
                    size={theme.icons.md}
                    color={theme.colors.action.primary}
                  />
                </View>
                <View style={styles.optionText}>
                  <AppText variant="bodyMd">{option.title}</AppText>
                  <AppText variant="captionMd" color="tertiary">
                    {option.message}
                  </AppText>
                </View>
                <AppIcon name="ChevronLeft" size={theme.icons.sm} color={theme.colors.text.tertiary} />
              </Pressable>
            ))}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
    sheet: {
      backgroundColor: theme.colors.background.surface,
      borderTopStartRadius: theme.radius["2xl"],
      borderTopEndRadius: theme.radius["2xl"],
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.xs,
    },
    options: { marginTop: theme.spacing.md, gap: theme.spacing.sm },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      backgroundColor: theme.colors.background.primary,
      minHeight: 72,
    },
    optionPressed: { opacity: theme.motion.pressed.opacity },
    optionIcon: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    optionText: { flex: 1, gap: 2 },
  });
}
