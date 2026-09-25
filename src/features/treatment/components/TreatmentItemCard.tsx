import React from "react";
import { View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import {
  formatMeasurementValue,
  measurementKindForUnit,
} from "@/src/lib/settings/measurementUnits";
import { useMeasurementUnits } from "@/src/lib/settings/useMeasurementUnits";
import { toPersianDigits } from "@/src/lib/settings/format";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Spacer } from "@/src/components/ui/Spacer";

import type { TreatmentItem } from "../types/treatment.types";

type TreatmentItemCardProps = {
  item: TreatmentItem;
  onPress: () => void;
};

export function TreatmentItemCard({ item, onPress }: TreatmentItemCardProps) {
  const theme = useAppTheme();
  const units = useMeasurementUnits();
  // Weight and height follow the account's unit; anything else (mmHg, °C, a
  // dose in mg) is printed exactly as it arrives, because for those the stored
  // unit *is* the agreed one.
  const numeric = Number(item.value);
  const kind = Number.isFinite(numeric) ? measurementKindForUnit(item.unit) : null;
  const valueText = kind
    ? toPersianDigits(formatMeasurementValue(numeric, kind, units))
    : item.unit
      ? `${item.value} ${item.unit}`
      : item.value;

  return (
    <Card
      variant="default"
      padding="md"
      interactive
      onPress={onPress}
      style={{
        marginBottom: theme.spacing.sm,
      }}
    >
        <View
          style={{
            flexDirection: "row-reverse",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <AppText
            variant="labelLg"
            color="primary"
            style={{
              flex: 1,
              textAlign: "right",
            }}
          >
            {item.title}
          </AppText>

          {valueText ? (
            <AppText
              variant="labelLg"
              color="primary"
              style={{
                marginStart: theme.spacing.sm,
              }}
            >
              {valueText}
            </AppText>
          ) : null}
        </View>

        {item.subtitle ? (
          <>
            <Spacer size={4} />

            <AppText
              variant="bodySm"
              color="secondary"
              style={{
                textAlign: "right",
              }}
            >
              {item.subtitle}
            </AppText>
          </>
        ) : null}

        {item.timeLabel ? (
          <>
            <Spacer size={8} />

            <AppText
              variant="captionMd"
              color="tertiary"
              style={{
                textAlign: "right",
              }}
            >
              {item.timeLabel}
            </AppText>
          </>
        ) : null}
    </Card>
  );
}
