import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import type { IconName } from "@/src/components/ui/AppIcon";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export type CareRecipientAvatarIconName = IconName;

export type CareRecipient = {
  id: string;
  name: string;
  subtitle?: string;
  initials?: string;
  avatarColor: string;
  avatarIconName?: IconName;
  isMe?: boolean;
};

type CareRecipientSelectorProps = {
  recipients: CareRecipient[];
  selectedRecipientId: string;
  onSelectRecipient: (recipientId: string) => void;
  onAddRecipientPress: () => void;
};

export function CareRecipientSelector({
  recipients,
  selectedRecipientId,
  onSelectRecipient,
  onAddRecipientPress,
}: CareRecipientSelectorProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.list}>
        {recipients.map((recipient) => {
          const isSelected = selectedRecipientId === recipient.id;

          return (
            <Pressable
              key={recipient.id}
              onPress={() => onSelectRecipient(recipient.id)}
              style={({ pressed }) => [
                styles.card,
                isSelected && styles.cardSelected,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.cardContent}>
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: recipient.avatarColor },
                  ]}
                >
                  {recipient.avatarIconName ? (
                    <AppIcon
                      name={recipient.avatarIconName}
                      size={22}
                      color={theme.colors.text.inverse}
                    />
                  ) : (
                    <AppText
                      variant="bodyMd"
                      weight="bold"
                      style={styles.avatarText}
                    >
                      {recipient.initials ?? ""}
                    </AppText>
                  )}
                </View>

                <View style={styles.textContainer}>
                  <AppText
                    variant="bodyMd"
                    weight="bold"
                    style={styles.name}
                    numberOfLines={1}
                  >
                    {recipient.name}
                    {recipient.isMe ? " (من)" : ""}
                  </AppText>

                  {!!recipient.subtitle && (
                    <AppText
                      variant="captionMd"
                      weight="medium"
                      style={styles.subtitle}
                      numberOfLines={1}
                    >
                      {recipient.subtitle}
                    </AppText>
                  )}
                </View>

                <View
                  style={[styles.radio, isSelected && styles.radioSelected]}
                >
                  {isSelected && <View style={styles.radioDot} />}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={onAddRecipientPress}
        style={({ pressed }) => [
          styles.addButton,
          pressed && styles.addButtonPressed,
        ]}
      >
        <AppIcon name="Plus" size={18} color={theme.colors.action.primary} />
        <AppText variant="bodyMd" weight="bold" style={styles.addButtonText}>
          افزودن فرد تحت مراقبت
        </AppText>
      </Pressable>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      gap: theme.spacing.xl,
    },

    list: {
      gap: theme.spacing.md,
    },

    card: {
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      minHeight: 76,
      justifyContent: "center",
    },

    cardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },

    cardContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },

    avatar: {
      width: 48,
      height: 48,
      borderRadius: theme.radius["2xl"],
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },

    avatarText: {
      color: theme.colors.text.inverse,
    },

    textContainer: {
      flex: 1,
      alignItems: "flex-end",
      justifyContent: "center",
    },

    name: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },

    subtitle: {
      color: theme.colors.text.tertiary,
      textAlign: "right",
      marginTop: theme.spacing.xxs,
    },

    radio: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.pill, // perfect circle (was raw 11 = width/2)
      borderWidth: 2,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },

    radioSelected: {
      borderColor: theme.colors.action.primary,
    },

    radioDot: {
      width: 10,
      height: 10,
      borderRadius: theme.radius.xs,
      backgroundColor: theme.colors.action.primary,
    },

    addButton: {
      alignSelf: "center",
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.full,
    },

    addButtonPressed: {
      opacity: 0.7,
    },

    addButtonText: {
      color: theme.colors.action.primary,
      textAlign: "center",
    },

    pressed: {
      opacity: 0.7,
    },
  });
