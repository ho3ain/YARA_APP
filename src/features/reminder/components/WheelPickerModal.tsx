import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { FlatList, Modal, Pressable, StyleSheet, View } from "react-native";

type Props = {
  visible: boolean;
  data: number[];
  onSelect: (v: number) => void;
  onClose: () => void;
};

export function WheelPickerModal({ visible, data, onSelect, onClose }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.container}>
          <FlatList
            data={data}
            keyExtractor={(i) => i.toString()}
            renderItem={({ item }) => (
              <Pressable
                style={styles.item}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
              >
                <AppText>{item}</AppText>
              </Pressable>
            )}
          />
        </View>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.35)",
    },

    container: {
      height: 260,
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
    },

    item: {
      height: 50,
      justifyContent: "center",
      alignItems: "center",
    },
  });
