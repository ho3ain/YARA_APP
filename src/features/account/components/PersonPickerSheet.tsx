/**
 * PersonPickerSheet — Phase 2 v3.
 *
 * BottomSheet for selecting the Active Person.
 * V1: only Self is shown.
 * V1.1+: will show Self + assigned patients.
 */

import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import React, { useCallback, useMemo, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ActivePersonInfo } from "../types/account.types";

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelectPerson: (person: ActivePersonInfo) => void;
};

export function PersonPickerSheet({ visible, onClose, onSelectPerson }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const activePerson = useAccountStore((s) => s.activePerson);

  const sheetRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["40%"], []);

  const handleSheetChanges = useCallback(
    (index: number) => {
      if (index === -1) onClose();
    },
    [onClose],
  );

  // Sync visibility
  React.useEffect(() => {
    if (visible) sheetRef.current?.present();
    else sheetRef.current?.dismiss();
  }, [visible]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      onChange={handleSheetChanges}
      backdropComponent={renderBackdrop}
      backgroundStyle={{
        backgroundColor: theme.colors.background.surface,
      }}
    >
      <BottomSheetView style={styles.content}>
        <View style={styles.header}>
          <AppText variant="headingMd">انتخاب فرد</AppText>
          <Spacer size={4} />
          <AppText variant="captionMd" color="secondary">
            فردی که می‌خواهید اطلاعات سلامت او را ببینید انتخاب کنید.
          </AppText>
        </View>

        <Spacer size={16} />

        {activePerson ? (
          <Pressable
            style={[
              styles.personRow,
              activePerson && styles.personRowSelected,
            ]}
            onPress={() => onSelectPerson(activePerson)}
          >
            <View style={styles.avatar}>
              <AppIcon
                name="User"
                size={24}
                color={theme.colors.text.primary}
              />
            </View>
            <View style={styles.textCol}>
              <AppText variant="bodyMd">{activePerson.displayName}</AppText>
              <AppText variant="captionMd" color="tertiary">
                {activePerson.type === "self" ? "خودم" : activePerson.relationship}
              </AppText>
            </View>
            <AppIcon
              name="Check"
              size={20}
              color={theme.colors.action.primary}
            />
          </Pressable>
        ) : null}

        <Spacer size={12} />

        <AppText variant="captionSm" color="tertiary" align="center">
          (در نسخه‌های بعدی، فرد مرتبط نیز نمایش داده می‌شود)
        </AppText>
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      flex: 1,
      padding: theme.spacing.lg,
    },
    header: {
      alignItems: "flex-start",
    },
    personRow: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    personRowSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: {
      flex: 1,
      marginHorizontal: 12,
    },
  });
