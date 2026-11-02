import React from "react";
import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { AppIcon } from "@/src/components/ui/AppIcon";
import {
  medicationAppearanceIcon,
  medicationAppearanceShape,
} from "@/src/features/treatment/utils/medicationAppearance";
import { MEDICATION_SHAPE_PATHS } from "@/src/features/treatment/utils/medicationShapePaths";

/**
 * One scalable outline for both the grid and the saved medication. A fill is
 * optional: the picker shows monochrome outlines, while the large preview and
 * detail card show the chosen medicine color inside the same shape.
 */
export function MedicationAppearanceGlyph({
  icon,
  dosageForm,
  size,
  color,
  fill,
  fallbackColor,
}: {
  icon?: string | null;
  dosageForm?: string | null;
  size: number;
  color: string;
  fill?: string;
  fallbackColor?: string;
}) {
  const shape = medicationAppearanceShape(icon, dosageForm);
  if (!shape) {
    return (
      <AppIcon
        name={medicationAppearanceIcon(icon, dosageForm)}
        size={size}
        color={fallbackColor ?? color}
      />
    );
  }
  const paths = MEDICATION_SHAPE_PATHS[shape];
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`medication-glyph-${shape}`}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 92 92">
        {/* Potrace paths use a doubled, bottom-up coordinate system. */}
        <G transform="translate(0 92) scale(0.5 -0.5)">
          {fill ? <Path d={paths.silhouette} fill={fill} /> : null}
          <Path d={paths.outline} fill={color} fillRule="evenodd" />
        </G>
      </Svg>
    </View>
  );
}
