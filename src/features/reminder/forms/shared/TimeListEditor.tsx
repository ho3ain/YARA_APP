import { Button } from "@/src/components/ui/Button";
import React from "react";
import { View } from "react-native";
import { TimePickerField } from "../ui/fields/TimePickerField";

type Props = {
  times: string[];
  onAdd: () => void;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
};

export function TimeListEditor({ times, onAdd, onEdit, onRemove }: Props) {
  return (
    <View style={{ gap: 12 }}>
      {times.map((t, i) => (
        <TimePickerField key={i} value={t} onPress={() => onEdit(i)} />
      ))}

      <Button title="افزودن زمان" variant="outline" onPress={onAdd} />
    </View>
  );
}
