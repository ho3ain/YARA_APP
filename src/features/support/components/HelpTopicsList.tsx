/**
 * HelpTopicsList — the help browsing/answer surface.
 *
 * Replaces the old FAQAccordion: same expand/collapse idea, but with real
 * accessibility (role=button, expanded state, Persian labels — the old rows
 * had none), truthful content from the help corpus (the old list documented a
 * control that does not exist), and optional real actions under each answer
 * (Help → Answer → Action — only destinations that actually exist).
 */

import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { HelpTopic } from "../model/helpTopics";

type Props = {
  topics: HelpTopic[];
  /** Controlled expansion (contextual help); uncontrolled when omitted. */
  expandedId?: string | null;
  /** Required to react to taps when `expandedId` is controlled. */
  onToggle?: (id: string | null) => void;
  onTopicAction?: (topic: HelpTopic) => void;
};

export function HelpTopicsList({
  topics,
  expandedId,
  onToggle,
  onTopicAction,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const [internalExpanded, setInternalExpanded] = useState<string | null>(null);

  const isControlled = expandedId !== undefined;
  const expanded = isControlled ? expandedId : internalExpanded;
  const toggle = (id: string) => {
    if (isControlled) {
      onToggle?.(expanded === id ? null : id);
      return;
    }
    setInternalExpanded((current) => (current === id ? null : id));
  };

  if (topics.length === 0) return null;

  return (
    <View>
      {topics.map((topic, index) => {
        const isExpanded = expanded === topic.id;
        return (
          <View
            key={topic.id}
            style={[
              styles.item,
              index > 0 && styles.itemBorder,
              index === topics.length - 1 && styles.itemLast,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isExpanded }}
              accessibilityLabel={topic.question}
              accessibilityHint={isExpanded ? "بستن پاسخ" : "نمایش پاسخ"}
              style={({ pressed }) => [styles.header, pressed && styles.pressed]}
              onPress={() => toggle(topic.id)}
            >
              <AppText variant="bodyMd" weight="medium" style={styles.question}>
                {topic.question}
              </AppText>
              <AppIcon
                name={isExpanded ? "ChevronUp" : "ChevronDown"}
                size={20}
                color={theme.colors.text.secondary}
              />
            </Pressable>
            {isExpanded ? (
              <View style={styles.answer}>
                <AppText variant="bodySm" color="secondary">
                  {topic.answer}
                </AppText>
                {topic.action ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={topic.action.label}
                    onPress={() => onTopicAction?.(topic)}
                    style={({ pressed }) => [styles.action, pressed && styles.pressed]}
                  >
                    <AppText variant="labelMd" color="primary" weight="medium">
                      {topic.action.label}
                    </AppText>
                    <AppIcon
                      name="ChevronLeft"
                      size={16}
                      color={theme.colors.action.primary}
                    />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    item: {
      paddingVertical: theme.spacing.xs,
    },
    itemBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    itemLast: {
      borderBottomWidth: 0,
    },
    header: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.xs,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    question: {
      flex: 1,
    },
    answer: {
      paddingHorizontal: theme.spacing.xs,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    action: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
      alignSelf: "flex-start",
    },
  });
