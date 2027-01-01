import React, { useEffect, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ConfettiBurst } from "./ConfettiBurst";

interface Props {
  isCompleted: boolean;
  isCompleting: boolean;
  /**
   * The scheduled time has passed: soft red fill, with the stronger
   * (darker) border signalling the passed time — never a stronger fill.
   */
  isOverdue?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}

export function QuickActionCircleButton({
  isCompleted,
  isCompleting,
  isOverdue = false,
  onPress,
  disabled,
  testID,
  accessibilityLabel,
}: Props) {
  const theme = useAppTheme();
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const [checkScaleAnim] = useState(
    () => new Animated.Value(isCompleted ? 1 : 0),
  );

  const isDone = isCompleted || isCompleting;

  useEffect(() => {
    if (isCompleting) {
      const seqAnim = Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 0.85,
          duration: 90,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1.25,
          friction: 3,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1.0,
          friction: 4,
          tension: 80,
          useNativeDriver: true,
        }),
      ]);
      seqAnim.start();

      checkScaleAnim.setValue(0);
      const checkAnim = Animated.spring(checkScaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 120,
        useNativeDriver: true,
      });
      checkAnim.start();

      return () => {
        seqAnim.stop();
        checkAnim.stop();
      };
    } else if (isCompleted) {
      scaleAnim.setValue(1);
      checkScaleAnim.setValue(1);
    } else {
      scaleAnim.setValue(1);
      checkScaleAnim.setValue(0);
    }
  }, [isCompleting, isCompleted, scaleAnim, checkScaleAnim]);

  return (
    <View style={styles.wrapper}>
      {isCompleting && <ConfettiBurst active={true} />}

      <Pressable
        testID={testID}
        disabled={disabled || isDone}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ??
          (isDone ? "انجام شد" : "تأیید مصرف سریع دارو")
        }
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.pressable}
      >
        <Animated.View
          style={[
            styles.circle,
            {
              backgroundColor: isDone
                ? theme.colors.status.success
                : isOverdue
                  ? theme.colors.status.errorSoft
                  : theme.colors.background.surface,
              borderColor: isDone
                ? theme.colors.status.success
                : isOverdue
                  ? theme.colors.status.error
                  : theme.colors.border.secondary,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {isDone ? (
            <Animated.View style={{ transform: [{ scale: checkScaleAnim }] }}>
              <AppIcon name="Check" size={16} color="#FFFFFF" strokeWidth={2.8} />
            </Animated.View>
          ) : null}
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  pressable: {
    padding: 4,
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
