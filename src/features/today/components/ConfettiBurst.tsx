import React, { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

interface ConfettiBurstProps {
  active: boolean;
  count?: number;
}

const CONFETTI_COLORS = [
  "#10B981", // Emerald
  "#F59E0B", // Gold / Amber
  "#EC4899", // Pink
  "#8B5CF6", // Purple
  "#3B82F6", // Blue
  "#EF4444", // Coral Red
  "#14B8A6", // Teal
  "#F97316", // Orange
  "#6366F1", // Indigo
  "#84CC16", // Lime
  "#06B6D4", // Cyan
  "#E11D48", // Rose
];

const PARTICLES = Array.from({ length: 12 }, (_, index) => {
  const angle = (index * 30 * Math.PI) / 180;
  const distance = 28 + (index % 3) * 8; // 28 to 44px burst radius
  const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
  const size = 5 + (index % 3) * 2; // 5 to 9px
  const isRect = index % 2 === 1;
  const rotateDeg = (index * 45) % 360;
  return {
    angle,
    distance,
    color,
    size,
    isRect,
    rotateDeg,
    targetX: Math.cos(angle) * distance,
    targetY: Math.sin(angle) * distance,
  };
});

export function ConfettiBurst({ active }: ConfettiBurstProps) {
  const [animProgress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (active) {
      animProgress.setValue(0);
      const anim = Animated.timing(animProgress, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      anim.start();
      return () => anim.stop();
    }
  }, [active, animProgress]);

  if (!active) return null;

  return (
    <View
      pointerEvents="none"
      style={styles.container}
      testID="confetti-burst"
    >
      {PARTICLES.map((p, idx) => {
        const translateX = animProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, p.targetX],
        });
        const translateY = animProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, p.targetY],
        });
        const scale = animProgress.interpolate({
          inputRange: [0, 0.15, 0.7, 1],
          outputRange: [0, 1.2, 1, 0],
        });
        const opacity = animProgress.interpolate({
          inputRange: [0, 0.1, 0.75, 1],
          outputRange: [0, 1, 0.9, 0],
        });
        const rotate = animProgress.interpolate({
          inputRange: [0, 1],
          outputRange: ["0deg", `${p.rotateDeg + 180}deg`],
        });

        return (
          <Animated.View
            key={`confetti-${idx}`}
            style={[
              styles.particle,
              {
                width: p.isRect ? p.size * 1.5 : p.size,
                height: p.size,
                borderRadius: p.isRect ? 2 : p.size / 2,
                backgroundColor: p.color,
                opacity,
                transform: [
                  { translateX },
                  { translateY },
                  { scale },
                  { rotate },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  particle: {
    position: "absolute",
  },
});
