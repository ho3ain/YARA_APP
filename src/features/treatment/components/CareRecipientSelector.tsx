import type { CareAvatarId } from "../avatar/careAvatar";
import { CareAvatarIllustration } from "./CareAvatarIllustration";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AnimatedSelectionCard } from "@/src/components/motion/AnimatedSelectionCard";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { ProgressAvatar } from "@/src/features/progress/components/ProgressAvatar";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export type CareRecipientAvatarIconName = IconName;
export type CareRecipient = {
  id: string;
  connectionId?: string;
  name: string;
  subtitle?: string;
  initials?: string;
  avatarColor: string;
  boxBgColor?: string;
  avatarIconName?: IconName;
  /** Local creation draft only, not an API avatar identifier. */
  avatarPersona?: CareAvatarId;
  isMe?: boolean;
  isLocalOnly?: boolean;
  isConnected?: boolean;
};
type AvatarPerson = { display_name: string; profile_picture_url: string | null; avatar_color: string | null; avatar_icon: string | null; is_self: boolean };
type Props = {
  recipients: CareRecipient[];
  selectedRecipientId: string;
  onSelectRecipient: (recipientId: string) => void;
  onAddRecipientPress: () => void;
  selfAvatar?: AvatarPerson | null;
};

export function CareRecipientSelector({ recipients, selectedRecipientId, onSelectRecipient, onAddRecipientPress, selfAvatar }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.container}>
      <View style={styles.list} accessibilityRole="radiogroup">
        {recipients.map((recipient) => {
          const selected = selectedRecipientId === recipient.id;
          const person = recipient.isMe
            ? selfAvatar ?? {
                display_name: recipient.name,
                profile_picture_url: null,
                avatar_color: null,
                avatar_icon: null,
                is_self: true,
              }
            : {
                display_name: recipient.name,
                profile_picture_url: null,
                avatar_color: null,
                avatar_icon: recipient.avatarIconName ?? null,
                is_self: false,
              };
          const label = recipient.isMe ? `${recipient.name} (خودم)` : recipient.name;

          const isConnectedCompanion = Boolean(
            !recipient.isMe &&
              (recipient.isConnected ||
                recipient.connectionId ||
                (!recipient.id.startsWith("care-recipient-") && recipient.id !== "me")),
          );
          const isLocal = Boolean(!recipient.isMe && !isConnectedCompanion);

          const trailingBadge = isConnectedCompanion ? (
            <View style={styles.companionBadge}>
              <AppIcon name="Users" size={13} color={theme.colors.action.primaryDark} />
              <AppText variant="captionSm" weight="bold" style={styles.companionBadgeText}>
                همراه
              </AppText>
            </View>
          ) : null;

          const subtitle = recipient.subtitle
            ? recipient.subtitle
            : isConnectedCompanion
              ? "عضو شبکه مراقبت"
              : isLocal
                ? "ثبت‌شده روی این دستگاه"
                : undefined;

          return (
            <AnimatedSelectionCard
              key={recipient.id}
              title={label}
              subtitle={subtitle}
              trailingBadge={trailingBadge}
              selected={selected}
              onPress={() => onSelectRecipient(recipient.id)}
              customBackgroundColor={recipient.boxBgColor}
              leading={
                recipient.avatarPersona && !recipient.isMe ? (
                  <View style={[styles.localAvatar, { backgroundColor: theme.colors.background.surface }]}>
                    <CareAvatarIllustration persona={recipient.avatarPersona} size={theme.spacing.xxl} />
                  </View>
                ) : (
                  <ProgressAvatar person={person} size={40} />
                )
              }
            />
          );
        })}
      </View>
      <Pressable onPress={onAddRecipientPress} accessibilityRole="button" accessibilityLabel="افزودن فرد تحت مراقبت"
        style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
        <AppIcon name="Plus" size={theme.icons.sm} color={theme.colors.action.primary} />
        <AppText variant="bodyMd" weight="bold" style={styles.addButtonText}>افزودن فرد تحت مراقبت</AppText>
      </Pressable>
    </View>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { gap: theme.spacing.xl },
    list: { gap: theme.spacing.sm },
    localAvatar: { width: theme.spacing[32], height: theme.spacing[32], borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    companionBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    companionBadgeText: {
      color: theme.colors.action.primaryDark,
      fontSize: 12,
      lineHeight: 16,
    },
    addButton: { alignSelf: "center", flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md, minHeight: theme.accessibility.touchTarget, borderRadius: theme.radius.pill },
    addButtonText: { color: theme.colors.action.primary, textAlign: "center" },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
