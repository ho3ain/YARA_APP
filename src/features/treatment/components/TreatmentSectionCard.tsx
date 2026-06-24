import React from "react";
import { Pressable, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Divider } from "@/src/components/ui/Divider";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";

import type {
  TreatmentItem,
  TreatmentSectionViewModel,
} from "../types/treatment.types";
import { TreatmentEmptyState } from "./TreatmentEmptyState";
import { TreatmentItemCard } from "./TreatmentItemCard";

type TreatmentSectionCardProps = {
  section: TreatmentSectionViewModel;
  items: TreatmentItem[];
  isExpanded: boolean;
  onToggle: () => void;
  onPressStart: () => void;
  onPressAdd: () => void;
  onPressItem: (item: TreatmentItem) => void;
};

export function TreatmentSectionCard({
  section,
  items,
  isExpanded,
  onToggle,
  onPressStart,
  onPressAdd,
  onPressItem,
}: TreatmentSectionCardProps) {
  const theme = useAppTheme();

  return (
    <Card
      variant="default"
      padding="none"
      style={{
        marginBottom: 16,
        overflow: "hidden",
      }}
    >
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => ({
          padding: theme.spacing[16],
          flexDirection: "row-reverse",
          alignItems: "center",
          backgroundColor: pressed
            ? theme.colors.background.secondary
            : "transparent",
        })}
      >
        <View
          style={{
            backgroundColor: theme.colors.background.secondary,
            padding: 8,
            borderRadius: theme.radius.md,
          }}
        >
          <AppIcon
            name="Activity"
            size={20}
            color={theme.colors.action.primary}
          />
        </View>

        <Spacer horizontal size={12} />

        <View style={{ flex: 1 }}>
          <AppText
            variant="headingSm"
            color="primary"
            style={{ textAlign: "right" }}
          >
            {section.title}
          </AppText>

          <AppText
            variant="captionMd"
            color="secondary"
            style={{ textAlign: "right" }}
          >
            {section.description}
          </AppText>
        </View>

        <AppIcon
          name={isExpanded ? "ChevronUp" : "ChevronDown"}
          size={20}
          color={theme.colors.text.secondary}
        />
      </Pressable>

      {isExpanded ? (
        <View
          style={{
            padding: theme.spacing[16],
            paddingTop: 0,
          }}
        >
          <Divider spacing={8} />

          <Spacer size={8} />

          {items.length > 0 ? (
            <>
              {items.map((item) => (
                <TreatmentItemCard
                  key={item.id}
                  item={item}
                  onPress={() => onPressItem(item)}
                />
              ))}

              <Spacer size={16} />

              <Button
                title={section.addButtonLabel}
                variant="secondary"
                leftIcon="Plus"
                fullWidth
                onPress={onPressAdd}
              />
            </>
          ) : (
            <TreatmentEmptyState
              title={section.emptyTitle}
              description={section.emptyDescription}
              buttonLabel={section.startButtonLabel}
              onPressStart={onPressStart}
            />
          )}
        </View>
      ) : null}
    </Card>
  );
}
