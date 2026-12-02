import React, { useMemo } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { MedicationSelectionHeader } from "./MedicationSelectionHeader";

type Entry = {
  id: string;
  name: string;
  subtitle?: string | null;
  icon?: IconName;
  disabled?: boolean;
};

type Props = {
  title: string;
  placeholder: string;
  query: string;
  onQuery: (value: string) => void;
  onBack: () => void;
  entries: Entry[];
  isLoading: boolean;
  isError: boolean;
  onSelect: (id: string) => void;
  onCustom?: () => void;
  topCustomLabel?: string;
  unavailableCustom?: boolean;
  hideSubtitles?: boolean;
  hideIcons?: boolean;
};

export function CatalogSearchScreen({
  title,
  placeholder,
  query,
  onQuery,
  onBack,
  entries,
  isLoading,
  isError,
  onSelect,
  onCustom,
  topCustomLabel,
  unavailableCustom,
  hideSubtitles = false,
  hideIcons = false,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const q = query.trim();

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <MedicationSelectionHeader title={title} onBack={onBack} />
      <View style={styles.search}>
        <SearchField
          value={query}
          onChangeText={onQuery}
          placeholder={placeholder}
          inputSize="sm"
          maxLength={255}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      {onCustom && !isLoading && !isError ? (
        <View style={styles.topActionContainer}>
          <Pressable
            onPress={onCustom}
            accessibilityRole="button"
            accessibilityLabel={topCustomLabel ?? "افزودن با نام دلخواه"}
            style={({ pressed }) => [
              styles.topActionCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.topActionContent}>
              <AppIcon
                name="ChevronLeft"
                size={theme.icons.sm}
                color={theme.colors.action.primary}
              />
              <AppText
                variant="bodyMd"
                weight="bold"
                style={{ color: theme.colors.action.primary }}
              >
                {topCustomLabel ?? "افزودن با نام دلخواه"}
              </AppText>
            </View>
            <View style={styles.topActionIconSlot}>
              <AppIcon
                name="Plus"
                size={theme.icons.md}
                color={theme.colors.action.primary}
              />
            </View>
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.center}>
          <Spinner size="large" />
        </View>
      ) : isError ? (
        <View style={styles.center}>
          <AppText color="error" align="center">
            دریافت فهرست ناموفق بود. اتصال خود را بررسی کنید.
          </AppText>
          {q && onCustom ? <CustomAction onPress={onCustom} /> : null}
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            q && onCustom ? (
              <CustomAction onPress={onCustom} />
            ) : q && unavailableCustom ? (
              <AppText
                color="secondary"
                variant="bodySm"
                align="center"
                style={styles.notice}
              >
                ثبت شاخص دلخواه در حال حاضر پشتیبانی نمی‌شود.
              </AppText>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <AppText variant="headingSm" align="center">
                {q ? `«${q}» پیدا نشد` : "فهرست موردی ندارد"}
              </AppText>
            </View>
          }
          renderItem={({ item, index }) => (
            <Pressable
              onPress={() => onSelect(item.id)}
              disabled={item.disabled}
              accessibilityRole="button"
              accessibilityLabel={item.name}
              accessibilityState={{ disabled: Boolean(item.disabled) }}
              style={({ pressed }) => [
                styles.row,
                index === 0 && styles.firstRow,
                index === entries.length - 1 && styles.lastRow,
                item.disabled && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {/* Right side in RTL: Title (and icon if enabled) */}
              <View style={styles.rightContent}>
                {!hideIcons && item.icon ? (
                  <AppIcon
                    name={item.icon}
                    size={theme.icons.md}
                    color={theme.colors.action.primary}
                  />
                ) : null}
                <View style={styles.texts}>
                  <AppText variant="bodyMd" weight="medium" align="right">
                    {item.name}
                  </AppText>
                  {!hideSubtitles && item.subtitle ? (
                    <AppText variant="captionMd" color="tertiary" align="right">
                      {item.subtitle}
                    </AppText>
                  ) : null}
                  {item.disabled ? (
                    <AppText variant="captionMd" color="secondary" align="right">
                      برای یادآور در دسترس نیست
                    </AppText>
                  ) : null}
                </View>
              </View>

              {/* Left side in RTL: Chevron pointing left */}
              <AppIcon
                name="ChevronLeft"
                size={theme.icons.sm}
                color={theme.colors.text.tertiary}
              />
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

function CustomAction({ onPress }: { onPress: () => void }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.custom}>
      <AppText variant="captionMd" color="secondary">
        مورد دلخواه را پیدا نکردید؟
      </AppText>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="ثبت با نام دلخواه"
        style={styles.customButton}
      >
        <AppText
          variant="labelLg"
          weight="bold"
          style={{ color: theme.colors.health.strong }}
        >
          ثبت با نام دلخواه
        </AppText>
      </Pressable>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    search: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
    },
    topActionContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.sm,
    },
    topActionCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    topActionContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    topActionIconSlot: {
      width: theme.spacing[32],
      height: theme.spacing[32],
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    list: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
    },
    center: {
      alignItems: "center",
      paddingTop: theme.spacing["6xl"],
      paddingHorizontal: theme.spacing.xl,
      gap: theme.spacing.md,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 52,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    firstRow: {
      borderTopLeftRadius: theme.radius.md,
      borderTopRightRadius: theme.radius.md,
    },
    lastRow: {
      borderBottomLeftRadius: theme.radius.md,
      borderBottomRightRadius: theme.radius.md,
      borderBottomWidth: 0,
    },
    rightContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    disabled: {
      opacity: theme.motion.pressed.opacity,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    texts: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    custom: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
    },
    customButton: {
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.md,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.primary,
    },
    notice: {
      paddingVertical: theme.spacing.sm,
    },
  });
}
