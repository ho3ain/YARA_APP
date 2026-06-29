import { AppText } from "@/src/components/ui/AppText";
import { ReminderDosePickerModal } from "@/src/features/reminder/components/dose-picker";
import React, { useState } from "react";
import { Pressable } from "react-native";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";

type Props = {
  value: number;
  unit?: string;
  onChange: (v: number) => void;
};

export function DoseEditor({ value, unit = "عدد", onChange }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <ReminderFieldWrapper label="دوز مصرف">
        <Pressable onPress={() => setVisible(true)}>
          <AppText>
            {value} {unit}
          </AppText>
        </Pressable>
      </ReminderFieldWrapper>

      <ReminderDosePickerModal
        visible={visible}
        value={value}
        unitLabel={unit}
        onCancel={() => setVisible(false)}
        onConfirm={(v) => {
          onChange(v);
          setVisible(false);
        }}
      />
    </>
  );
}
