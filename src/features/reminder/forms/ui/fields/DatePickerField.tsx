import { AppText } from "@/src/components/ui/AppText";
import { CalendarPickerModal } from "@/src/features/reminder/components/calendar";
import { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import { formatJalaliDisplayDate } from "@/src/shared/calendar/jalaliDate";
import React, { useState } from "react";
import { Pressable } from "react-native";
import { ReminderFieldWrapper } from "./ReminderFieldWrapper";

type Props = {
  label?: string;
  value?: CalendarDateValue;
  onChange: (value: CalendarDateValue) => void;
};

export function DatePickerField({ label, value, onChange }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <ReminderFieldWrapper label={label}>
        <Pressable onPress={() => setVisible(true)}>
          <AppText>
            {value ? formatJalaliDisplayDate(value) : "انتخاب تاریخ"}
          </AppText>
        </Pressable>
      </ReminderFieldWrapper>

      <CalendarPickerModal
        visible={visible}
        value={value}
        onCancel={() => setVisible(false)}
        onConfirm={(date) => {
          onChange(date);
          setVisible(false);
        }}
      />
    </>
  );
}
