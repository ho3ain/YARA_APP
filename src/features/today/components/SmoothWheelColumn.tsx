import React, { useCallback, useEffect, useMemo, useRef } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { haptics } from "@/src/lib/haptics";

export interface SmoothWheelColumnProps {
  value: number;
  onChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
  label?: string;
  padZero?: boolean;
  underlineWidth?: number;
  disabled?: boolean;
  itemHeight?: number;
}

const DEFAULT_ITEM_HEIGHT = 44;

export function SmoothWheelColumn({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  padZero = false,
  underlineWidth = 60,
  disabled = false,
  itemHeight = DEFAULT_ITEM_HEIGHT,
}: SmoothWheelColumnProps) {
  const listRef = useRef<FlatList<number>>(null);
  const isUserScrollingRef = useRef(false);
  const lastIndexRef = useRef<number>(-1);

  // Generate range of values
  const items = useMemo(() => {
    const list: number[] = [];
    for (let v = min; v <= max; v += step) {
      list.push(v);
    }
    return list;
  }, [min, max, step]);

  const selectedIndex = useMemo(() => {
    const idx = items.indexOf(value);
    if (idx >= 0) return idx;
    // Find closest index if exact value is not in steps
    let closestIdx = 0;
    let minDiff = Infinity;
    items.forEach((item, i) => {
      const diff = Math.abs(item - value);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = i;
      }
    });
    return closestIdx;
  }, [items, value]);

  // Keep last index in sync
  useEffect(() => {
    lastIndexRef.current = selectedIndex;
  }, [selectedIndex]);

  // Scroll to position when external value changes and not currently user-scrolling
  useEffect(() => {
    if (!isUserScrollingRef.current && listRef.current && selectedIndex >= 0) {
      try {
        listRef.current.scrollToOffset({
          offset: selectedIndex * itemHeight,
          animated: true,
        });
      } catch {
        // Safe fallback
      }
    }
  }, [selectedIndex, itemHeight]);

  const selectIndex = useCallback(
    (index: number, animated = true) => {
      if (disabled) return;
      const boundedIndex = Math.max(0, Math.min(items.length - 1, index));
      const nextValue = items[boundedIndex];
      if (nextValue !== undefined && nextValue !== value) {
        onChange(nextValue);
        haptics.selection();
      }
      try {
        listRef.current?.scrollToOffset({
          offset: boundedIndex * itemHeight,
          animated,
        });
      } catch {
        // Safe fallback
      }
    },
    [disabled, items, itemHeight, value, onChange],
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      const index = Math.round(offsetY / itemHeight);
      const boundedIndex = Math.max(0, Math.min(items.length - 1, index));

      if (boundedIndex !== lastIndexRef.current) {
        lastIndexRef.current = boundedIndex;
        const nextValue = items[boundedIndex];
        if (nextValue !== undefined && nextValue !== value) {
          onChange(nextValue);
          haptics.selection();
        }
      }
    },
    [items, itemHeight, value, onChange],
  );

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      isUserScrollingRef.current = false;
      const offsetY = e.nativeEvent.contentOffset.y;
      const index = Math.round(offsetY / itemHeight);
      const boundedIndex = Math.max(0, Math.min(items.length - 1, index));
      const nextValue = items[boundedIndex];
      if (nextValue !== undefined && nextValue !== value) {
        onChange(nextValue);
      }
    },
    [itemHeight, items, value, onChange],
  );

  const formatNum = useCallback(
    (num: number) => {
      if (padZero) {
        return String(num).padStart(2, "0");
      }
      return String(num);
    },
    [padZero],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: number; index: number }) => {
      const isSelected = index === selectedIndex;
      return (
        <Pressable
          onPress={() => selectIndex(index)}
          style={[styles.itemContainer, { height: itemHeight }]}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`${item}`}
          accessibilityState={{ selected: isSelected }}
        >
          <AppText
            style={isSelected ? styles.activeText : styles.mutedText}
            numberOfLines={1}
          >
            {formatNum(item)}
          </AppText>
        </Pressable>
      );
    },
    [selectedIndex, itemHeight, disabled, formatNum, selectIndex],
  );

  return (
    <View style={styles.columnRoot}>
      <View
        style={[styles.wheelFrame, { height: itemHeight * 3 }]}
        pointerEvents={disabled ? "none" : "auto"}
      >
        {/* Apple-style selection underline indicator */}
        <View
          pointerEvents="none"
          style={[
            styles.selectionIndicator,
            {
              top: itemHeight,
              height: itemHeight,
              width: underlineWidth,
            },
          ]}
        >
          <View style={[styles.underlineBar, { width: underlineWidth }]} />
        </View>

        <FlatList
          ref={listRef}
          data={items}
          renderItem={renderItem}
          keyExtractor={(item) => String(item)}
          initialScrollIndex={selectedIndex >= 0 ? selectedIndex : 0}
          getItemLayout={(_, index) => ({
            length: itemHeight,
            offset: itemHeight * index,
            index,
          })}
          snapToInterval={itemHeight}
          snapToAlignment="center"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingVertical: itemHeight }}
          onScrollBeginDrag={() => {
            isUserScrollingRef.current = true;
          }}
          onScroll={handleScroll}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          onScrollEndDrag={() => {
            isUserScrollingRef.current = false;
          }}
          scrollEventThrottle={16}
        />
      </View>

      {/* Sub-label below column */}
      {label ? (
        <AppText style={styles.columnLabelText}>{label}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  columnRoot: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 64,
  },
  wheelFrame: {
    overflow: "hidden",
    position: "relative",
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  selectionIndicator: {
    position: "absolute",
    alignSelf: "center",
    justifyContent: "flex-end",
    alignItems: "center",
    zIndex: 1,
  },
  underlineBar: {
    height: 2,
    backgroundColor: "#1F2937",
    marginBottom: 4,
    borderRadius: 1,
  },
  itemContainer: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  mutedText: {
    fontSize: 16,
    color: "#9E9E9E",
    fontWeight: "400",
    textAlign: "center",
  },
  activeText: {
    fontSize: 26,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
  },
  columnLabelText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4B5563",
    marginTop: 6,
    textAlign: "center",
  },
});
