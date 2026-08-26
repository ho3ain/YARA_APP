import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toJalaali } from "@/src/utils/jalaali";

const PERSIAN_DAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

interface Props {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onGoToToday: () => void;
}

export function PersianWeekCalendar({ selectedDate, onSelectDate, onGoToToday }: Props) {
  const theme = useAppTheme();
  
  const getStartOfWeek = (d: Date) => {
    const day = d.getDay();
    const diff = (day + 1) % 7; 
    const start = new Date(d);
    start.setDate(d.getDate() - diff);
    start.setHours(0,0,0,0);
    return start;
  };

  const startOfWeek = getStartOfWeek(selectedDate);
  const weekDates = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return d;
  });

  const handlePrevWeek = () => {
    const prev = new Date(selectedDate);
    prev.setDate(selectedDate.getDate() - 7);
    onSelectDate(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(selectedDate);
    next.setDate(selectedDate.getDate() + 7);
    onSelectDate(next);
  };

  const today = new Date();
  today.setHours(0,0,0,0);
  const isToday = selectedDate.toDateString() === today.toDateString();
  
  const currentJalali = toJalaali(selectedDate.getFullYear(), selectedDate.getMonth() + 1, selectedDate.getDate());

  return (
    <View style={styles.container}>
      <View style={styles.monthHeader}>
        <Pressable onPress={handlePrevWeek} style={styles.navBtn}>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.text.secondary} />
        </Pressable>
        <AppText variant="bodyMd" weight="bold">
          {MONTHS[currentJalali.jm - 1]} {currentJalali.jy}
        </AppText>
        <Pressable onPress={handleNextWeek} style={styles.navBtn}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.text.secondary} />
        </Pressable>
      </View>

      <View style={styles.daysRow}>
        {weekDates.map((date, i) => {
          const jalali = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
          const isSelected = date.toDateString() === selectedDate.toDateString();
          const isDateToday = date.toDateString() === today.toDateString();

          return (
            <Pressable
              key={i}
              onPress={() => onSelectDate(date)}
              style={[
                styles.dayCol,
                isSelected && { backgroundColor: theme.colors.action.primary, borderRadius: 12 }
              ]}
            >
              <AppText
                variant="captionSm"
                color={isSelected ? "inverse" : "tertiary"}
                style={styles.dayName}
              >
                {PERSIAN_DAYS[i]}
              </AppText>
              <AppText
                variant="bodyMd"
                weight="bold"
                color={isSelected ? "inverse" : isDateToday ? "primary" : "secondary"}
              >
                {jalali.jd}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {!isToday && (
        <Pressable onPress={onGoToToday} style={styles.todayButton}>
          <AppText variant="captionMd" color="primary" weight="medium">رفتن به امروز</AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center'
  },
  monthHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  navBtn: {
    padding: 8,
  },
  daysRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    width: '100%',
  },
  dayCol: {
    alignItems: 'center',
    paddingVertical: 8,
    width: 40,
  },
  dayName: {
    marginBottom: 4,
  },
  todayButton: {
    marginTop: 12,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  }
});
