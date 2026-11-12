/**
 * ImageZoomViewer — the canonical full-screen image viewer (B5, §27/A).
 *
 * Gesture + shared-value infrastructure → components/motion (raw-reanimated
 * allowlist path), the same class as ui/Sheet. One consumer: content images
 * (article covers) via `ContentCoverImage`'s tap. It deliberately does NOT
 * take photos, uploads, or an external viewer dependency.
 *
 * Contract:
 *  - pinch zoom (1..4), double-tap toggle (1 ↔ 2.5), pan while zoomed;
 *  - close: ✕ button, backdrop tap, or the Android system back — the viewer
 *    never traps the user;
 *  - accessibility: pinch is NEVER the only way — zoom in/out BUTTONS carry
 *    the same state, the image keeps its Persian label, the dialog announces
 *    itself, and the zoom level is read out as text;
 *  - reduced motion: every zoom/collapse becomes instant (token-resolved);
 *  - performance: ONE image node, shared values on the UI thread, state
 *    released on close (the Modal unmounts the whole subtree).
 */
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useCallback, useEffect, useState } from "react";
import {
  BackHandler,
  I18nManager,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { spacing } from "@/src/constants/spacing";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Image } from "expo-image";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useMotion } from "@/src/lib/motion/accessibility";
import { toPersianDigits } from "@/src/utils/digits";

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

/** Persian read-out of the zoom level (the text channel for the zoom state). */
export function zoomLabelFor(scale: number): string {
  return `بزرگ‌نمایی ${toPersianDigits(String(Math.round(scale * 10) / 10))} برابر`;
}

export function ImageZoomViewer({
  uri,
  accessibilityLabel,
  onClose,
}: {
  uri: string;
  /** The image's Persian description (from the host screen). */
  accessibilityLabel: string;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const motion = useMotion();
  const isRTL = I18nManager.getConstants().isRTL === true;

  // The zoom level MIRRORED into React state: shared values are not
  // reactive to the render loop, so the a11y readout and button-disabled
  // states key off this mirror, published from the UI thread via runOnJS.
  const [zoom, setZoom] = useState(MIN_SCALE);
  const publishZoom = useCallback((next: number) => setZoom(next), []);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // One resolved animation: under reduced motion this is duration 0.
  const zoomMs = motion.duration("fast");

  const animateTo = useCallback(
    (nextScale: number) => {
      "worklet";
      const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale));
      scale.set(withTiming(clamped, { duration: zoomMs }));
      savedScale.set(clamped);
      runOnJS(publishZoom)(clamped);
      // Zooming back out also recenters — a half-panned 1× view is a trap.
      if (clamped === MIN_SCALE) {
        translateX.set(withTiming(0, { duration: zoomMs }));
        translateY.set(withTiming(0, { duration: zoomMs }));
        savedTranslateX.set(0);
        savedTranslateY.set(0);
      }
    },
    [zoomMs, publishZoom, scale, savedScale, translateX, translateY, savedTranslateX, savedTranslateY],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      animateTo(savedScale.get() * factor);
    },
    [animateTo, savedScale],
  );

  // Android system back closes the viewer (never the app).
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.set(Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, savedScale.value * event.scale),
      ));
    })
    .onEnd(() => {
      // Commit the gesture's ACTUAL result: the live scale (already clamped
      // in onUpdate) becomes the new saved baseline. A fixed ×1 here would
      // silently discard the user's pinch.
      savedScale.set(scale.value);
      runOnJS(publishZoom)(scale.value);
    });

  const pan = Gesture.Pan()
    .minPointers(1)
    .maxPointers(1)
    .onUpdate((event) => {
      if (savedScale.value <= MIN_SCALE) return;
      const maxX = ((savedScale.value - 1) * 200) / 1;
      const maxY = ((savedScale.value - 1) * 300) / 1;
      translateX.set(Math.min(maxX, Math.max(-maxX, savedTranslateX.value + event.translationX)));
      translateY.set(Math.min(maxY, Math.max(-maxY, savedTranslateY.value + event.translationY)));
    })
    .onEnd(() => {
      savedTranslateX.set(translateX.value);
      savedTranslateY.set(translateY.value);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      runOnJS(zoomBy)(savedScale.value > MIN_SCALE ? 1 / DOUBLE_TAP_SCALE : DOUBLE_TAP_SCALE);
    });

  const composed = Gesture.Simultaneous(pinch, Gesture.Exclusive(doubleTap, pan));

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Modal
      transparent
      animationType={motion.reduced ? "none" : "fade"}
      visible
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* Modal renders into its own host — gestures need their own root here. */}
      <GestureHandlerRootView style={styles.root}>
        {/* Same modal-a11y pattern as the canonical Sheet: the surface is
            marked modal (RN 0.86 has no `dialog` role in its type union — the
            label + viewIsModal is what screen readers actually announce). */}
        <View
          accessibilityViewIsModal
          accessibilityLabel={`نمایش تصویر تمام‌صفحه: ${accessibilityLabel}`}
          style={[styles.backdrop, { backgroundColor: theme.colors.overlay.backdrop }]}
        >
          {/* Backdrop tap = the bonus close path; the ANNOUNCED close door is
              the ✕ control below (one label, one door — no duplicate). */}
          <Pressable
            onPress={onClose}
            style={StyleSheet.absoluteFill}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <GestureDetector gesture={composed}>
            <Animated.View style={[styles.imageSlot, imageStyle]}>
              <Image
                source={{ uri }}
                style={styles.image}
                contentFit="contain"
                accessible
                accessibilityLabel={accessibilityLabel}
                accessibilityValue={{ text: zoomLabelFor(zoom) }}
                testID="zoom-viewer-image"
              />
            </Animated.View>
          </GestureDetector>

          {/* Controls — the non-gesture channel, RTL-safe (logical start). */}
          <View
            style={[
              styles.controls,
              isRTL ? styles.controlsStart : styles.controlsEnd,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="بزرگ‌نمایی بیشتر"
              onPress={() => zoomBy(1.5)}
              disabled={zoom >= MAX_SCALE}
              style={({ pressed }) => [
                styles.controlButton,
                { backgroundColor: theme.colors.overlay.backdrop },
                pressed && { opacity: theme.motion.pressed.opacity },
              ]}
              hitSlop={theme.accessibility.hitSlop}
            >
              <AppIcon name="ZoomIn" size={theme.icons.md} color={theme.colors.text.inverse} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="بزرگ‌نمایی کمتر"
              onPress={() => zoomBy(1 / 1.5)}
              disabled={zoom <= MIN_SCALE}
              style={({ pressed }) => [
                styles.controlButton,
                { backgroundColor: theme.colors.overlay.backdrop },
                pressed && { opacity: theme.motion.pressed.opacity },
              ]}
              hitSlop={theme.accessibility.hitSlop}
            >
              <AppIcon name="ZoomOut" size={theme.icons.md} color={theme.colors.text.inverse} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="بستن تصویر"
              onPress={onClose}
              style={({ pressed }) => [
                styles.controlButton,
                { backgroundColor: theme.colors.overlay.backdrop },
                pressed && { opacity: theme.motion.pressed.opacity },
              ]}
              hitSlop={theme.accessibility.hitSlop}
            >
              <AppIcon name="X" size={theme.icons.md} color={theme.colors.text.inverse} />
            </Pressable>
          </View>

          {/* The zoom level lives in TEXT too — never gesture-only state. */}
          <View style={styles.zoomReadout} pointerEvents="none">
            <AppText variant="captionSm" style={{ color: theme.colors.text.inverse }}>
              {zoomLabelFor(zoom)}
            </AppText>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { flex: 1 },
  imageSlot: { flex: 1 },
  image: { flex: 1 },
  controls: {
    position: "absolute",
    top: 48,
    flexDirection: "row",
    gap: spacing.md,
  },
  controlsStart: { left: 16 },
  controlsEnd: { right: 16 },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomReadout: {
    position: "absolute",
    bottom: 32,
    alignSelf: "center",
  },
});
