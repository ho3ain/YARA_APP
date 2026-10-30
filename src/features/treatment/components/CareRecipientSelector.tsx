import type { CareAvatarId } from "../avatar/careAvatar";
import { CareAvatarIllustration } from "./CareAvatarIllustration";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { ProgressAvatar } from "@/src/features/progress/components/ProgressAvatar";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export type CareRecipientAvatarIconName = IconName;
export type CareRecipient = {
  id: string;
  name: string;
  subtitle?: string;
  initials?: string;
  avatarColor: string;
  avatarIconName?: IconName;
  /** Local creation draft only, not an API avatar identifier. */
  avatarPersona?: CareAvatarId;
  isMe?: boolean;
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
          return (
            <Pressable key={recipient.id} onPress={() => onSelectRecipient(recipient.id)}
              accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }}
              style={({ pressed }) => [styles.card, selected && styles.cardSelected, pressed && styles.pressed]}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {recipient.avatarPersona && !recipient.isMe ? <View style={[styles.localAvatar, { backgroundColor: recipient.avatarColor }]}><CareAvatarIllustration persona={recipient.avatarPersona} size={theme.spacing.xxl} /></View> : <ProgressAvatar person={person} size={40} />}
              </View>
              <AppText variant="bodyMd" weight="medium" align="right" style={styles.name}>{label}</AppText>
              <View style={[styles.radio, selected && styles.radioSelected]}>{selected ? <View style={styles.radioDot} /> : null}</View>
            </Pressable>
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
    card: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md,
      borderRadius: theme.radius.lg, backgroundColor: theme.colors.background.surface,
      borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary,
      paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, minHeight: theme.accessibility.touchTarget },
    cardSelected: { borderColor: theme.colors.action.primary, backgroundColor: theme.colors.action.primarySoft },
    localAvatar: { width: theme.spacing[32], height: theme.spacing[32], borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    name: { flex: 1 },
    radio: { width: 22, height: 22, borderRadius: theme.radius.pill, borderWidth: theme.borders.medium,
      borderColor: theme.colors.border.primary, alignItems: "center", justifyContent: "center" },
    radioSelected: { borderColor: theme.colors.action.primary },
    radioDot: { width: 10, height: 10, borderRadius: theme.radius.pill, backgroundColor: theme.colors.action.primary },
    addButton: { alignSelf: "center", flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md, minHeight: theme.accessibility.touchTarget, borderRadius: theme.radius.pill },
    addButtonText: { color: theme.colors.action.primary, textAlign: "center" },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
