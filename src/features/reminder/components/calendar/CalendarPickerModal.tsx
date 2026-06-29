import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  ListRenderItemInfo,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import {
  buildJalaliMonthGrid,
  clampJalaliDay,
  createJalaliDate,
  getJalaliYearOptions,
  getTodayJalaliDate,
} from "../../../../shared/calendar/jalaliDate";

import { JALALI_WEEKDAY_FULL_LABELS } from "../../../../shared/calendar/calendar.constants";
import { CalendarDateValue } from "../../../../shared/calendar/calendar.types";
import { MonthGrid } from "./MonthGrid";
import { MonthYearSelector } from "./MonthYearSelector";

type Props = {
  visible: boolean;
  value?: CalendarDateValue;
  onCancel: () => void;
  onConfirm: (date: CalendarDateValue) => void;
};

const YEAR_COLUMNS = 3;
const YEAR_ITEM_HEIGHT = 52;

export const CalendarPickerModal: React.FC<Props> = ({
  visible,
  value,
  onCancel,
  onConfirm,
}) => {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const yearListRef = useRef<FlatList<number>>(null);

  const today = getTodayJalaliDate();
  const initial = value ?? today;

  const [visibleYear, setVisibleYear] = useState(initial.year);
  const [visibleMonth, setVisibleMonth] = useState(initial.month);
  const [currentDay, setCurrentDay] = useState(initial.day);
  const [isYearSelectorOpen, setIsYearSelectorOpen] = useState(false);

  const yearOptions = useMemo(
    () => getJalaliYearOptions(visibleYear, 150, 150),
    [visibleYear],
  );

  const selectedYearIndex = useMemo(
    () => yearOptions.findIndex((item) => item === visibleYear),
    [yearOptions, visibleYear],
  );

  useEffect(() => {
    if (!isYearSelectorOpen || selectedYearIndex < 0) return;

    requestAnimationFrame(() => {
      const rowIndex = Math.floor(selectedYearIndex / YEAR_COLUMNS);

      yearListRef.current?.scrollToOffset({
        offset: rowIndex * YEAR_ITEM_HEIGHT,
        animated: false,
      });
    });
  }, [isYearSelectorOpen, selectedYearIndex]);

  const cells = useMemo(
    () =>
      buildJalaliMonthGrid(
        visibleYear,
        visibleMonth,
        createJalaliDate(visibleYear, visibleMonth, currentDay),
      ),
    [visibleYear, visibleMonth, currentDay],
  );

  const changeMonth = (delta: number) => {
    let newMonth = visibleMonth + delta;
    let newYear = visibleYear;

    if (newMonth > 12) {
      newMonth = 1;
      newYear++;
    } else if (newMonth < 1) {
      newMonth = 12;
      newYear--;
    }

    const newDay = clampJalaliDay(newYear, newMonth, currentDay);

    setVisibleYear(newYear);
    setVisibleMonth(newMonth);
    setCurrentDay(newDay);
  };

  const handleSelectYear = (year: number) => {
    const newDay = clampJalaliDay(year, visibleMonth, currentDay);

    setVisibleYear(year);
    setCurrentDay(newDay);
    setIsYearSelectorOpen(false);
  };

  const handleToday = () => {
    setVisibleYear(today.year);
    setVisibleMonth(today.month);
    setCurrentDay(today.day);
    setIsYearSelectorOpen(false);
  };

  const handleConfirm = () => {
    onConfirm(createJalaliDate(visibleYear, visibleMonth, currentDay));
  };

  const renderYearItem = ({ item }: ListRenderItemInfo<number>) => {
    const isActive = item === visibleYear;

    return (
      <Pressable
        style={[styles.yearItem, isActive && styles.yearItemActive]}
        onPress={() => handleSelectYear(item)}
      >
        <AppText style={[styles.yearItemText, isActive && styles.activeYear]}>
          {item}
        </AppText>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.calendarContainer}>
            <MonthYearSelector
              year={visibleYear}
              month={visibleMonth}
              onChangeMonth={changeMonth}
              yearOptions={yearOptions}
              onSelectYear={handleSelectYear}
              isYearSelectorOpen={isYearSelectorOpen}
              onToggleYearSelector={() =>
                setIsYearSelectorOpen((prev) => !prev)
              }
            />

            {!isYearSelectorOpen ? (
              <>
                <View style={styles.weekRow}>
                  {JALALI_WEEKDAY_FULL_LABELS.map((label) => (
                    <AppText key={label} style={styles.weekText}>
                      {label}
                    </AppText>
                  ))}
                </View>

                <MonthGrid cells={cells} onSelectDay={setCurrentDay} />

                <Pressable style={styles.todayButton} onPress={handleToday}>
                  <AppText style={styles.todayText}>بازگشت به امروز</AppText>
                </Pressable>
              </>
            ) : (
              <View style={styles.yearOverlay}>
                <FlatList
                  ref={yearListRef}
                  data={yearOptions}
                  keyExtractor={(item) => item.toString()}
                  renderItem={renderYearItem}
                  numColumns={YEAR_COLUMNS}
                  showsVerticalScrollIndicator
                  nestedScrollEnabled
                  contentContainerStyle={styles.yearListContent}
                  columnWrapperStyle={styles.yearColumnWrapper}
                  snapToInterval={YEAR_ITEM_HEIGHT}
                  decelerationRate="fast"
                  getItemLayout={(_, index) => {
                    const rowIndex = Math.floor(index / YEAR_COLUMNS);

                    return {
                      length: YEAR_ITEM_HEIGHT,
                      offset: rowIndex * YEAR_ITEM_HEIGHT,
                      index,
                    };
                  }}
                />
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <Pressable onPress={onCancel} hitSlop={theme.accessibility.hitSlop}>
              <AppText style={styles.cancelText}>لغو</AppText>
            </Pressable>

            <Pressable
              onPress={handleConfirm}
              hitSlop={theme.accessibility.hitSlop}
            >
              <AppText style={styles.confirmText}>تأیید</AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.3)",
      justifyContent: "center",
      padding: theme.spacing.lg,
    },

    container: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.sm,
      overflow: "visible",
    },

    calendarContainer: {
      position: "relative",
      minHeight: 360,
      overflow: "hidden",
    },

    weekRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.xs,
    },

    weekText: {
      flex: 1,
      textAlign: "center",
      color: theme.colors.text.secondary,
      fontSize: 12,
    },

    todayButton: {
      alignSelf: "center",
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.md,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.background.disabled,
      borderRadius: theme.radius.md,
    },

    todayText: {
      color: theme.colors.action.primary,
      fontWeight: "500",
    },

    yearOverlay: {
      flex: 1,
      marginTop: theme.spacing.xs,
    },

    yearListContent: {
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing.md,
    },

    yearColumnWrapper: {
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },

    yearItem: {
      flex: 1,
      height: YEAR_ITEM_HEIGHT,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.md,
      borderWidth: theme.borders?.thin ?? 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },

    yearItemActive: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.background.disabled,
    },

    yearItemText: {
      color: theme.colors.text.primary,
      fontSize: theme.typography.body.sm.fontSize,
      lineHeight: theme.typography.body.sm.lineHeight,
      fontWeight: theme.typography.body.sm.fontWeight,
      textAlign: "center",
    },

    activeYear: {
      color: theme.colors.action.primary,
      fontWeight: theme.typography.label.lg.fontWeight,
    },

    footer: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: theme.spacing.lg,
      marginTop: theme.spacing.sm,
      padding: 12,
    },

    cancelText: {
      color: theme.colors.status.error,
      marginHorizontal: 8,
    },

    confirmText: {
      color: theme.colors.action.primary,
      fontWeight: "600",
      marginHorizontal: 8,
    },
  });
