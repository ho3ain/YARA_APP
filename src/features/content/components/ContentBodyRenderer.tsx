import { useMemo } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { fontWeights } from "@/src/constants/typography";
import type { ContentBlock, ContentInline } from "../model/contentBody";
import { isSafeExternalContentHref } from "../model/contentBody";

/**
 * The article body, rendered from parsed blocks.
 *
 * There is no WebView and no `dangerouslySetInnerHTML` in this file, and that is the
 * point: the model layer has already reduced the editorial body to a list of blocks whose
 * runs carry text plus at most a bold, an italic, or a validated http(s) link. A body that
 * arrived as prose becomes one paragraph per blank-line group; a body that arrived as HTML
 * becomes the same shape after the allowlist parse, and every tag it carried that the
 * allowlist does not know has been dropped along with its attributes.
 *
 * Everything is explicitly RTL (`textAlign: "right"`, `writingDirection` on the container)
 * rather than relying on a global `forceRTL`, which the app must not toggle: mixed Hebrew
 * or Latin fragments inside a Persian paragraph still align to the block, and a code sample
 * or an English drug name keeps its own direction because the run, not the screen, decides.
 *
 * Typography is the design system's own reading scale (`bodyLg` for prose, `headingSm` for
 * a section) with a generous line height. No gradient, no glass, no shadow under text.
 */
export type ContentBodyRendererProps = {
  blocks: ContentBlock[];
  /** Sent when a link is refused, so the screen can say why nothing opened. */
  onUnsafeLink?: () => void;
};

export function ContentBodyRenderer({ blocks, onUnsafeLink }: ContentBodyRendererProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (blocks.length === 0) return null;

  return (
    <View style={styles.root} accessible={false}>
      {blocks.map((block, index) => {
        const key = `block-${index}`;
        if (block.type === "heading") {
          return (
            <AppText key={key} variant="headingSm" color="primary" align="right" style={styles.heading}>
              {renderRuns(block.runs, theme, styles, onUnsafeLink)}
            </AppText>
          );
        }
        if (block.type === "quote") {
          return (
            <View key={key} style={styles.quote}>
              <AppText variant="bodyMd" color="secondary" align="right" style={styles.quoteText}>
                {renderRuns(block.runs, theme, styles, onUnsafeLink)}
              </AppText>
            </View>
          );
        }
        if (block.type === "list") {
          return (
            <View key={key} style={styles.list}>
              {block.items.map((item, itemIndex) => (
                <View key={`${key}-item-${itemIndex}`} style={styles.listRow}>
                  {/* RTL: the marker sits at the trailing edge, so it is rendered last in
                      a row whose direction the container already flips. */}
                  <AppText variant="bodyMd" color="primary" align="right" style={styles.listText}>
                    {renderRuns(item, theme, styles, onUnsafeLink)}
                  </AppText>
                  <Text style={styles.marker}>
                    {block.ordered ? `${toPersianMarker(itemIndex + 1)}.` : "•"}
                  </Text>
                </View>
              ))}
            </View>
          );
        }
        return (
          <AppText key={key} variant="bodyLg" color="primary" align="right" style={styles.paragraph}>
            {renderRuns(block.runs, theme, styles, onUnsafeLink)}
          </AppText>
        );
      })}
    </View>
  );
}

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

function toPersianMarker(value: number): string {
  return String(value)
    .split("")
    .map((char) => PERSIAN_DIGITS[Number(char)] ?? char)
    .join("");
}

type Theme = ReturnType<typeof useAppTheme>;
type Styles = ReturnType<typeof createStyles>;

/** Runs → `Text` children, so marks stay inline and selectable instead of stacking. */
function renderRuns(runs: ContentInline[], theme: Theme, styles: Styles, onUnsafeLink?: () => void) {
  return runs.map((run, index) => {
    if ("href" in run) {
      const safe = isSafeExternalContentHref(run.href);
      if (!safe) {
        return (
          <Text key={`run-${index}`} style={styles.linkDisabled}>
            {run.text}
          </Text>
        );
      }
      return (
        <Text
          key={`run-${index}`}
          style={styles.link}
          onPress={() => {
            void Linking.openURL(run.href).catch(() => {
              onUnsafeLink?.();
            });
          }}
          accessibilityRole="link"
          accessibilityLabel={run.text}
        >
          {run.text}
        </Text>
      );
    }
    if (run.bold || run.italic) {
      return (
        <Text
          key={`run-${index}`}
          style={[
            run.bold ? styles.bold : null,
            run.italic ? styles.italic : null,
          ]}
        >
          {run.text}
        </Text>
      );
    }
    return <Text key={`run-${index}`}>{run.text}</Text>;
  });
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    root: {
      gap: theme.spacing[16],
      writingDirection: "rtl",
    },
    paragraph: {
      textAlign: "right",
      lineHeight: 30,
      writingDirection: "rtl",
    },
    heading: {
      textAlign: "right",
      marginTop: theme.spacing[8],
      lineHeight: 26,
    },
    quote: {
      borderRightWidth: 3,
      borderRightColor: theme.colors.border.primary,
      paddingRight: theme.spacing[12],
      paddingVertical: theme.spacing[4],
    },
    quoteText: {
      textAlign: "right",
      lineHeight: theme.typography.body.md.lineHeight,
      color: theme.colors.text.secondary,
    },
    list: {
      gap: theme.spacing[8],
    },
    listRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing[8],
    },
    listText: {
      flex: 1,
      textAlign: "right",
      lineHeight: 28,
    },
    marker: {
      color: theme.colors.text.secondary,
      fontSize: theme.typography.body.md.fontSize,
      lineHeight: 28,
      minWidth: 20,
      textAlign: "center",
    },
    bold: {
      // Genuine strong emphasis (P0 §24) — the ONE bold in body content,
      // sourced from the weight token, applied as a literal value so a theme
      // change in the typography scale cannot silently thin article emphasis.
      fontWeight: fontWeights.bold,
    },
    italic: {
      fontStyle: "italic",
    },
    link: {
      color: theme.colors.action.primary,
      textDecorationLine: "underline",
    },
    linkDisabled: {
      color: theme.colors.text.secondary,
      textDecorationLine: "none",
    },
  });
