import { Sheet } from "@/src/components/ui/Sheet";
import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { FlatList, Pressable, StyleSheet } from "react-native";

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
    <Sheet visible={visible} onClose={onClose}>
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
    </Sheet>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({


    item: {
      height: 50,
      justifyContent: "center",
      alignItems: "center",
    },
  });
