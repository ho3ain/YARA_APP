import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * An article's cover, with the placeholder the reader sees while it arrives.
 *
 * `expo-image` is already a dependency and is what the rest of the app uses for remote
 * images, so this is not a new system: the choices here are only about content. The aspect
 * ratio is fixed at the layout level, which is what stops a card from jumping when the
 * image lands, and `contentFit="cover"` means a tall or wide cover is cropped rather than
 * stretched — a distorted medication photo on a health article reads as broken software.
 *
 * When there is no cover, nothing is invented: the block collapses to a tinted panel using
 * the theme's own surface colour, so the card keeps its rhythm without a fake illustration.
 */
type Props = {
  uri: string | null | undefined;
  /** Persian description of the picture, for screen readers. */
  accessibilityLabel: string;
  height?: number;
  /**
   * B5 (§27) — when provided the cover becomes tappable and the HOST renders
   * the full-screen zoom viewer (`components/motion/ImageZoomViewer`). The
   * component itself stays a pure image; the viewer lives where the screen
   * owns its state.
   */
  onPress?: () => void;
};

export function ContentCoverImage({ uri, accessibilityLabel, height = 168, onPress }: Props) {
  const theme = useAppTheme();
  // §39/A — a failed download is a STATE, not a silent blank: the panel keeps
  // the card's rhythm and names itself for the screen reader.
  const [failed, setFailed] = useState(false);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        frame: {
          width: "100%",
          height,
          borderRadius: theme.radius.lg,
          overflow: "hidden",
          backgroundColor: theme.colors.background.surface,
        },
        image: { width: "100%", height: "100%" },
        fallback: {
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.background.secondary,
        },
      }),
    [theme, height],
  );

  const showImage = uri !== null && uri !== undefined && !failed;

  return (
    <View style={styles.frame} accessibilityLabel={accessibilityLabel}>
      {showImage ? (
        onPress ? (
          // B5 — tappable cover: the whole frame is the target (≥44dp at the
          // default heights), with a role so screen readers offer the action.
          <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel={`مشاهدهٔ تمام‌صفحه: ${accessibilityLabel}`}
            onPress={onPress}
            style={StyleSheet.absoluteFill}
            hitSlop={4}
          >
            <Image
              source={{ uri }}
              style={styles.image}
              contentFit="cover"
              transition={150}
              placeholder={{ blurhash: "y=L.R*00-;t7IVofWBj[~qWBayof" }}
              onError={() => setFailed(true)}
              accessibilityLabel={accessibilityLabel}
              recyclingKey={uri}
              testID="content-cover-image"
            />
          </Pressable>
        ) : (
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="cover"
            transition={150}
            placeholder={{ blurhash: "y=L.R*00-;t7IVofWBj[~qWBayof" }}
            onError={() => setFailed(true)}
            accessibilityLabel={accessibilityLabel}
            recyclingKey={uri}
            testID="content-cover-image"
          />
        )
      ) : (
        <View
          style={styles.fallback}
          testID={failed ? "content-cover-failed" : "content-cover-empty"}
        >
          <AppIcon
            name={failed ? "ImageOff" : "FileImage"}
            size={28}
            color={theme.colors.text.tertiary}
          />
        </View>
      )}
    </View>
  );
}
