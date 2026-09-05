import React from "react";
import { TouchableOpacity, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import {
  formatMeasurementValue,
  measurementKindForUnit,
} from "@/src/lib/settings/measurementUnits";
import { useMeasurementUnits } from "@/src/lib/settings/useMeasurementUnits";
import { toPersianDigits } from "@/src/lib/settings/format";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";

import type { TreatmentItem } from "../types/treatment.types";

type TreatmentItemCardProps = {
  item: TreatmentItem;
  onPress: () => void;
};

export function TreatmentItemCard({ item, onPress }: TreatmentItemCardProps) {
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
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Card
        variant="default"
        padding="md"
        style={{
          marginBottom: 8,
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
                marginLeft: 8,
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
    </TouchableOpacity>
  );
}
