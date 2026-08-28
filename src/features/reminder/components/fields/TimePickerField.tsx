import { AppText } from "@/src/components/ui/AppText";
import { ReminderTimePickerModal } from "@/src/features/reminder/components/time-picker";
import React, { useState } from "react";
import { Pressable } from "react-native";
import { stringToTimeValue, timeValueToString } from "../../forms/utils/timeAdapter";
import { ReminderFieldWrapper } from "./ReminderFieldWrapper";

type Props = {
  label?: string;
  value?: string;
  onChange: (value: string) => void;
};

export function TimePickerField({ label, value, onChange }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <ReminderFieldWrapper label={label}>
        <Pressable onPress={() => setVisible(true)}>
          <AppText>{value ?? "انتخاب ساعت"}</AppText>
        </Pressable>
      </ReminderFieldWrapper>

      <ReminderTimePickerModal
        visible={visible}
        value={value ? stringToTimeValue(value) : undefined}
        onCancel={() => setVisible(false)}
        onConfirm={(timeValue) => {
          onChange(timeValueToString(timeValue));
          setVisible(false);
        }}
      />
    </>
  );
}
