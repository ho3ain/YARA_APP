import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

export interface OccurrenceNoteModalProps {
  visible: boolean;
  title?: string;
  initialNote?: string;
  placeholder?: string;
  helperText?: string;
  maxLength?: number;
  onCancel: () => void;
  onSave: (note: string) => void;
}

export function OccurrenceNoteModal(props: OccurrenceNoteModalProps) {
  if (!props.visible) return null;
  return (
    <OccurrenceNoteModalContent key={props.initialNote ?? ""} {...props} />
  );
}

function OccurrenceNoteModalContent({
  visible,
  title = "افزودن یادداشت شخصی",
  initialNote = "",
  placeholder = "می‌توانید یادداشت شخصی خود را در اینجا وارد کنید.",
  helperText = "مشاهده یادداشت‌ها در روند و گزارش سلامت",
  maxLength = 150,
  onCancel,
  onSave,
}: OccurrenceNoteModalProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const [draft, setDraft] = useState(initialNote);

  const handleConfirm = () => {
    onSave(draft.slice(0, maxLength));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.modalOverlay} onPress={onCancel}>
        <Pressable
          style={styles.noteModalCard}
          onPress={(e) => e.stopPropagation()}
        >
          <AppText
            variant="headingSm"
            weight="bold"
            color="primary"
            align="right"
            style={styles.noteModalTitle}
          >
            {title}
          </AppText>

          <View style={styles.noteInnerBox}>
            <TextInput
              style={styles.modalTextInput}
              placeholder={placeholder}
              placeholderTextColor={theme.colors.text.tertiary}
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={maxLength}
              autoFocus
              textAlign="right"
            />

            <View style={styles.noteInnerFooter}>
              <View style={styles.editNoteHelperWrap}>
                <AppIcon
                  name="Info"
                  size={13}
                  color={theme.colors.text.tertiary}
                />
                <AppText variant="captionSm" color="tertiary">
                  {helperText}
                </AppText>
              </View>
              <AppText variant="captionSm" color="tertiary">
                {`${toPersianDigits(draft.length)}/${toPersianDigits(maxLength)}`}
              </AppText>
            </View>
          </View>

          {/* Bottom Actions Row */}
          <View style={styles.modalActionRow}>
            <Pressable
              onPress={onCancel}
              style={styles.modalTextBtn}
              accessibilityRole="button"
              accessibilityLabel="لغو"
            >
              <AppText
                variant="bodyMd"
                weight="bold"
                style={styles.modalCancelText}
              >
                لغو
              </AppText>
            </Pressable>

            <Pressable
              onPress={handleConfirm}
              style={styles.modalTextBtn}
              accessibilityRole="button"
              accessibilityLabel="تأیید"
            >
              <AppText
                variant="bodyMd"
                weight="bold"
                style={styles.modalConfirmText}
              >
                تأیید
              </AppText>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    noteModalCard: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: "#FFFFFF",
      borderRadius: 16,
      padding: 20,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8,
    },
    noteModalTitle: {
      marginBottom: 14,
    },
    noteInnerBox: {
      borderWidth: 1,
      borderColor: "#E5E7EB",
      borderRadius: 12,
      backgroundColor: "#F9FAFB",
      padding: 12,
      marginBottom: 18,
    },
    modalTextInput: {
      minHeight: 90,
      maxHeight: 140,
      textAlignVertical: "top",
      fontSize: 14,
      color: "#1F2937",
      padding: 0,
    },
    noteInnerFooter: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 8,
      borderTopWidth: 1,
      borderTopColor: "#F3F4F6",
      paddingTop: 6,
    },
    editNoteHelperWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    modalActionRow: {
      flexDirection: "row-reverse",
      justifyContent: "flex-end",
      gap: 16,
    },
    modalTextBtn: {
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    modalCancelText: {
      color: "#4B5563",
    },
    modalConfirmText: {
      color: "#00C48C",
    },
  });
