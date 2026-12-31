import React, { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  Dimensions,
  ScrollView,
} from "react-native";
import Svg, {
  Path,
  Rect,
  Circle,
  G,
  Defs,
  Pattern,
  Line,
} from "react-native-svg";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { celebrate } from "@/src/lib/celebration";

export interface InjectionSiteBox {
  id: string;
  nameFa: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const INJECTION_BOXES: InjectionSiteBox[] = [
  // Right Arm (Viewer Left)
  { id: "arm_r_1", nameFa: "بازوی راست (بالا)", x: 74, y: 135, width: 50, height: 42 },
  { id: "arm_r_2", nameFa: "بازوی راست (وسط)", x: 58, y: 185, width: 50, height: 42 },
  { id: "arm_r_3", nameFa: "بازوی راست (پایین)", x: 40, y: 232, width: 50, height: 42 },

  // Left Arm (Viewer Right)
  { id: "arm_l_1", nameFa: "بازوی چپ (بالا)", x: 280, y: 135, width: 50, height: 42 },
  { id: "arm_l_2", nameFa: "بازوی چپ (وسط)", x: 296, y: 185, width: 50, height: 42 },
  { id: "arm_l_3", nameFa: "بازوی چپ (پایین)", x: 314, y: 232, width: 50, height: 42 },

  // Abdomen (6 Quadrants: 2 columns x 3 rows)
  { id: "abd_r_1", nameFa: "شکم راست (بالا)", x: 118, y: 255, width: 50, height: 42 },
  { id: "abd_l_1", nameFa: "شکم چپ (بالا)", x: 178, y: 255, width: 50, height: 42 },
  { id: "abd_m_1", nameFa: "شکم چپ (وسط)", x: 238, y: 260, width: 50, height: 42 },

  { id: "abd_r_2", nameFa: "شکم راست (پایین)", x: 118, y: 305, width: 50, height: 42 },
  { id: "abd_l_2", nameFa: "شکم وسط (پایین)", x: 178, y: 305, width: 50, height: 42 },
  { id: "abd_m_2", nameFa: "شکم چپ (پایین)", x: 238, y: 305, width: 50, height: 42 },

  // Right Thigh (Viewer Left: 2 columns x 3 rows)
  { id: "thigh_r_1", nameFa: "ران راست (بیرونی بالا)", x: 78, y: 390, width: 50, height: 42 },
  { id: "thigh_r_2", nameFa: "ران راست (داخلی بالا)", x: 138, y: 390, width: 50, height: 42 },
  { id: "thigh_r_3", nameFa: "ران راست (بیرونی وسط)", x: 82, y: 440, width: 50, height: 42 },
  { id: "thigh_r_4", nameFa: "ران راست (داخلی وسط)", x: 142, y: 440, width: 50, height: 42 },
  { id: "thigh_r_5", nameFa: "ران راست (بیرونی پایین)", x: 86, y: 490, width: 50, height: 42 },
  { id: "thigh_r_6", nameFa: "ران راست (داخلی پایین)", x: 146, y: 490, width: 50, height: 42 },

  // Left Thigh (Viewer Right: 2 columns x 3 rows)
  { id: "thigh_l_1", nameFa: "ران چپ (داخلی بالا)", x: 218, y: 390, width: 50, height: 42 },
  { id: "thigh_l_2", nameFa: "ران چپ (بیرونی بالا)", x: 278, y: 390, width: 50, height: 42 },
  { id: "thigh_l_3", nameFa: "ران چپ (داخلی وسط)", x: 214, y: 440, width: 50, height: 42 },
  { id: "thigh_l_4", nameFa: "ران چپ (بیرونی وسط)", x: 274, y: 440, width: 50, height: 42 },
  { id: "thigh_l_5", nameFa: "ران چپ (داخلی پایین)", x: 210, y: 490, width: 50, height: 42 },
  { id: "thigh_l_6", nameFa: "ران چپ (بیرونی پایین)", x: 270, y: 490, width: 50, height: 42 },
];

export function getInjectionSiteLabel(id: string | null | undefined): string | null {
  if (!id) return null;
  const match = INJECTION_BOXES.find((b) => b.id === id);
  return match ? match.nameFa : "محل ثبت‌شده";
}

interface InjectionSiteModalProps {
  visible: boolean;
  selectedSiteId: string | null;
  onClose: () => void;
  onSave: (siteId: string | null) => void;
}

export function InjectionSiteModal(props: InjectionSiteModalProps) {
  // Remounting on each open seeds the draft from the current prop without an
  // effect that writes state after commit (react-hooks/set-state-in-effect).
  if (!props.visible) return null;
  return (
    <InjectionSiteModalContent
      key={props.selectedSiteId ?? "none"}
      {...props}
    />
  );
}

function InjectionSiteModalContent({
  visible,
  selectedSiteId,
  onClose,
  onSave,
}: InjectionSiteModalProps) {
  const theme = useAppTheme();
  const [tempSelectedId, setTempSelectedId] = useState<string | null>(selectedSiteId);
  const [showInfo, setShowInfo] = useState(false);

  const handleSelect = (id: string) => {
    setTempSelectedId((prev) => (prev === id ? null : id));
  };

  const handleClear = () => {
    setTempSelectedId(null);
  };

  const handleSave = () => {
    onSave(tempSelectedId);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.topHeader}>
          <Pressable
            onPress={onClose}
            style={styles.circleBtn}
            accessibilityRole="button"
            accessibilityLabel="بستن"
          >
            <AppIcon name="X" size={20} color="#FFFFFF" />
          </Pressable>

          <Pressable
            onPress={() => setShowInfo((prev) => !prev)}
            style={styles.circleBtn}
            accessibilityRole="button"
            accessibilityLabel="راهنما"
          >
            <AppIcon name="Info" size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Info dialog banner if active */}
        {showInfo && (
          <View style={styles.infoBanner}>
            <AppText variant="captionMd" color="primary" align="right">
              چرخش منظم محل‌های تزریق به جلوگیری از آسیب بافت چربی زیرپوستی (لیپودیستروفی) و جذب بهتر دارو کمک می‌کند.
            </AppText>
          </View>
        )}

        {/* Human Silhouette & Grid Overlay */}
        <View style={styles.silhouetteContainer}>
          <Svg width={380} height={550} viewBox="0 0 400 560">
            <Defs>
              {/* Green striped pattern */}
              <Pattern
                id="greenStripes"
                width={8}
                height={6}
                patternUnits="userSpaceOnUse"
              >
                <Rect width={8} height={6} fill="#E8F8F2" />
                <Line
                  x1={0}
                  y1={3}
                  x2={8}
                  y2={3}
                  stroke="#00C48C"
                  strokeWidth={1.2}
                />
              </Pattern>

              {/* Gold dotted pattern */}
              <Pattern
                id="goldDots"
                width={6}
                height={6}
                patternUnits="userSpaceOnUse"
              >
                <Rect width={6} height={6} fill="#FEFCE8" />
                <Circle cx={3} cy={3} r={1.2} fill="#CA8A04" />
              </Pattern>
            </Defs>

            {/* Anatomical Human Body Silhouette (Front View) */}
            <G id="bodySilhouette" fill="#E5E7EB">
              {/* Head */}
              <Circle cx={202} cy={60} r={46} />
              {/* Neck */}
              <Path d="M 186 100 L 186 120 L 218 120 L 218 100 Z" />
              {/* Torso & Shoulders */}
              <Path d="M 116 122 Q 202 112 288 122 Q 278 210 270 340 Q 202 348 134 340 Q 126 210 116 122 Z" />
              {/* Right Arm */}
              <Path d="M 116 124 Q 68 160 52 260 Q 66 264 84 175 L 118 128 Z" />
              {/* Left Arm */}
              <Path d="M 288 124 Q 336 160 352 260 Q 338 264 320 175 L 286 128 Z" />
              {/* Right Leg / Thigh */}
              <Path d="M 134 340 Q 126 440 134 540 L 194 540 Q 198 440 200 344 Z" />
              {/* Left Leg / Thigh */}
              <Path d="M 270 340 Q 278 440 270 540 L 210 540 Q 206 440 204 344 Z" />

              {/* Navel & Chest details */}
              <Circle cx={202} cy={275} r={3} fill="#D1D5DB" />
              <Circle cx={152} cy={185} r={3} fill="#D1D5DB" />
              <Circle cx={252} cy={185} r={3} fill="#D1D5DB" />
            </G>

            {/* Injection Site Grid Boxes */}
            {INJECTION_BOXES.map((box) => {
              const isSelected = tempSelectedId === box.id;
              return (
                <G
                  key={box.id}
                  onPress={() => handleSelect(box.id)}
                  accessibilityRole="button"
                  accessibilityLabel={box.nameFa}
                >
                  {/* Box Container */}
                  <Rect
                    x={box.x}
                    y={box.y}
                    width={box.width}
                    height={box.height}
                    rx={6}
                    ry={6}
                    fill={isSelected ? "url(#goldDots)" : "url(#greenStripes)"}
                    stroke={isSelected ? "#CA8A04" : "#00C48C"}
                    strokeWidth={isSelected ? 2.5 : 1.8}
                  />

                  {/* Target Bullseye indicator when selected */}
                  {isSelected && (
                    <G>
                      <Circle
                        cx={box.x + box.width / 2}
                        cy={box.y + box.height / 2}
                        r={11}
                        fill="none"
                        stroke="#854D0E"
                        strokeWidth={2}
                      />
                      <Circle
                        cx={box.x + box.width / 2}
                        cy={box.y + box.height / 2}
                        r={4.5}
                        fill="#854D0E"
                      />
                    </G>
                  )}
                </G>
              );
            })}
          </Svg>
        </View>

        {/* Bottom Actions Footer */}
        <View style={styles.footerContainer}>
          <Pressable
            onPress={handleClear}
            style={styles.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="پاک کردن"
          >
            <AppText style={styles.clearBtnText}>پاک کردن</AppText>
          </Pressable>

          <Pressable
            onPress={handleSave}
            style={styles.saveBtn}
            accessibilityRole="button"
            accessibilityLabel="ذخیره"
          >
            <AppText style={styles.saveBtnText}>ذخیره</AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    justifyContent: "space-between",
  },
  topHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 8,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#374151",
    justifyContent: "center",
    alignItems: "center",
  },
  infoBanner: {
    marginHorizontal: 20,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  silhouetteContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  footerContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 36,
    paddingTop: 12,
    gap: 16,
  },
  clearBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FEEAE5",
    justifyContent: "center",
    alignItems: "center",
  },
  clearBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#8D3B2E",
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#1F2937",
    justifyContent: "center",
    alignItems: "center",
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
