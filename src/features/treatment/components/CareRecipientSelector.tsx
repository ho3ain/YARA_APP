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
          const person = recipient.isMe ? selfAvatar ?? {
            display_name: recipient.name, profile_picture_url: null, avatar_color: null, avatar_icon: null, is_self: true,
          } : {
            display_name: recipient.name, profile_picture_url: null,
            avatar_color: recipient.avatarColor, avatar_icon: recipient.avatarIconName ?? null, is_self: false,
          };
          const label = recipient.isMe ? `${recipient.name} (خودم)` : recipient.name;

          const isConnectedCompanion = Boolean(
            !recipient.isMe &&
              (recipient.isConnected ||
                recipient.connectionId ||
                (!recipient.id.startsWith("care-recipient-") && recipient.id !== "me")),
          );
          const isLocal = Boolean(!recipient.isMe && !isConnectedCompanion);

          const badge = isConnectedCompanion
            ? "همراه متصل"
            : isLocal
              ? "روی دستگاه"
              : undefined;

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
              badge={badge}
              selected={selected}
              onPress={() => onSelectRecipient(recipient.id)}
              customBackgroundColor={recipient.boxBgColor}
              leading={
                recipient.avatarPersona && !recipient.isMe ? (
                  <View style={[styles.localAvatar, { backgroundColor: recipient.avatarColor }]}>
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
    addButton: { alignSelf: "center", flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md, minHeight: theme.accessibility.touchTarget, borderRadius: theme.radius.pill },
    addButtonText: { color: theme.colors.action.primary, textAlign: "center" },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
