import React, { useState, useEffect } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { useQuery } from "@tanstack/react-query";
import Svg, {
  Path,
  Circle,
  G,
  Text as SvgText,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";
import type { AppTheme } from "@/src/theme/types";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { medicationApi } from "@/src/lib/api/endpoints/medication";
import {
  type InjectionSiteId,
  type InjectionViewMode,
  type PatientInjectionRecord,
  INJECTION_SITE_DEFINITIONS,
  getSiteCategoryColor,
  getSiteCategoryLabel,
} from "../types/injectionSite.types";
import { usePatientInjectionHistoryStore } from "../state/patientInjectionHistoryStore";

interface Props {
  selectedSiteId?: InjectionSiteId | null;
  onSelectSite?: (siteId: InjectionSiteId) => void;
  patientId?: string;
  readOnly?: boolean;
}

export function InjectionSiteMap({
  selectedSiteId,
  onSelectSite,
  patientId,
  readOnly = false,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  // Default view to the selected site's view if selected, otherwise "front"
  const initialView: InjectionViewMode =
    selectedSiteId && INJECTION_SITE_DEFINITIONS[selectedSiteId]?.view === "back"
      ? "back"
      : "front";

  const [viewMode, setViewMode] = useState<InjectionViewMode>(initialView);

  const getSiteStatus = usePatientInjectionHistoryStore(
    (state) => state.getSiteStatus,
  );
  const lastInjected = usePatientInjectionHistoryStore((state) =>
    state.getLastInjectedSite(patientId),
  );
  const setServerRecords = usePatientInjectionHistoryStore(
    (state) => state.setServerRecords,
  );

  const { data: serverInjections } = useQuery({
    queryKey: ["patient-injections", patientId],
    queryFn: () => medicationApi.getPatientInjectionHistory(patientId),
    staleTime: 60_000,
    retry: 1,
  });

  useEffect(() => {
    if (serverInjections && Array.isArray(serverInjections)) {
      const mapped: PatientInjectionRecord[] = serverInjections.map((item) => ({
        id: item.id,
        patientId: item.patient_id,
        medicationId: item.patient_medication_id,
        medicationName: item.medication_name ?? "داروی تزریقی",
        occurrenceId: item.occurrence_id ?? undefined,
        siteId: item.injection_site as InjectionSiteId,
        injectedAt: item.injected_at,
        createdAt: item.created_at,
      }));
      void setServerRecords(mapped);
    }
  }, [serverInjections, setServerRecords]);

  const currentSites = Object.values(INJECTION_SITE_DEFINITIONS).filter(
    (def) => def.view === viewMode,
  );

  const selectedSiteDef = selectedSiteId
    ? INJECTION_SITE_DEFINITIONS[selectedSiteId]
    : null;
  const selectedStatus = selectedSiteId
    ? getSiteStatus(selectedSiteId, patientId)
    : null;

  return (
    <View style={styles.container}>
      {/* View Switcher */}
      <View style={styles.tabContainer}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: viewMode === "front" }}
          accessibilityLabel="نمای روبرو (جلو)"
          onPress={() => setViewMode("front")}
          style={[styles.tab, viewMode === "front" && styles.tabActive]}
        >
          <AppText
            variant="captionMd"
            weight={viewMode === "front" ? "bold" : "regular"}
            color={viewMode === "front" ? "primary" : "secondary"}
          >
            نمای روبرو (جلو)
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: viewMode === "back" }}
          accessibilityLabel="نمای پشت"
          onPress={() => setViewMode("back")}
          style={[styles.tab, viewMode === "back" && styles.tabActive]}
        >
          <AppText
            variant="captionMd"
            weight={viewMode === "back" ? "bold" : "regular"}
            color={viewMode === "back" ? "primary" : "secondary"}
          >
            نمای پشت
          </AppText>
        </Pressable>
      </View>

      {/* SVG Anatomical Map */}
      <View style={styles.mapCard}>
        <Svg width={220} height={250} viewBox="0 0 220 250">
          <Defs>
            <LinearGradient id="bodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={theme.colors.border.secondary} stopOpacity="0.4" />
              <Stop offset="100%" stopColor={theme.colors.border.secondary} stopOpacity="0.7" />
            </LinearGradient>
          </Defs>

          {/* Anatomical Silhouette */}
          {viewMode === "front" ? (
            <G id="frontSilhouette">
              {/* Head & Neck */}
              <Circle cx={110} cy={22} r={16} fill="url(#bodyGrad)" />
              <Path d="M 104 38 L 104 46 L 116 46 L 116 38 Z" fill="url(#bodyGrad)" />
              {/* Torso & Shoulders */}
              <Path
                d="M 70 48 Q 110 44 150 48 Q 146 80 142 140 Q 110 144 78 140 Q 74 80 70 48 Z"
                fill="url(#bodyGrad)"
              />
              {/* Arms */}
              <Path
                d="M 68 50 Q 42 70 38 120 Q 46 122 56 75 L 70 52 Z"
                fill="url(#bodyGrad)"
              />
              <Path
                d="M 152 50 Q 178 70 182 120 Q 174 122 164 75 L 150 52 Z"
                fill="url(#bodyGrad)"
              />
              {/* Forearms */}
              <Path
                d="M 38 120 L 32 165 Q 40 167 48 125 Z"
                fill="url(#bodyGrad)"
              />
              <Path
                d="M 182 120 L 188 165 Q 180 167 172 125 Z"
                fill="url(#bodyGrad)"
              />
              {/* Legs */}
              <Path
                d="M 78 140 Q 74 185 76 240 L 98 240 Q 102 185 106 142 Z"
                fill="url(#bodyGrad)"
              />
              <Path
                d="M 142 140 Q 146 185 144 240 L 122 240 Q 118 185 114 142 Z"
                fill="url(#bodyGrad)"
              />
              {/* Umbilicus mark */}
              <Circle cx={110} cy={114} r={2} fill={theme.colors.border.primary} />
            </G>
          ) : (
            <G id="backSilhouette">
              {/* Head & Neck */}
              <Circle cx={110} cy={22} r={16} fill="url(#bodyGrad)" />
              <Path d="M 104 38 L 104 46 L 116 46 L 116 38 Z" fill="url(#bodyGrad)" />
              {/* Torso & Back */}
              <Path
                d="M 70 48 Q 110 44 150 48 Q 146 80 142 140 Q 110 144 78 140 Q 74 80 70 48 Z"
                fill="url(#bodyGrad)"
              />
              {/* Back Arms */}
              <Path
                d="M 68 50 Q 42 70 38 120 Q 46 122 56 75 L 70 52 Z"
                fill="url(#bodyGrad)"
              />
              <Path
                d="M 152 50 Q 178 70 182 120 Q 174 122 164 75 L 150 52 Z"
                fill="url(#bodyGrad)"
              />
              {/* Forearms */}
              <Path
                d="M 38 120 L 32 165 Q 40 167 48 125 Z"
                fill="url(#bodyGrad)"
              />
              <Path
                d="M 182 120 L 188 165 Q 180 167 172 125 Z"
                fill="url(#bodyGrad)"
              />
              {/* Buttocks & Back Legs */}
              <Path
                d="M 78 140 Q 74 185 76 240 L 98 240 Q 102 185 106 142 Z"
                fill="url(#bodyGrad)"
              />
              <Path
                d="M 142 140 Q 146 185 144 240 L 122 240 Q 118 185 114 142 Z"
                fill="url(#bodyGrad)"
              />
              {/* Spine crease hint */}
              <Path
                d="M 110 55 L 110 135"
                stroke={theme.colors.border.primary}
                strokeWidth={1}
                strokeDasharray="2,3"
              />
            </G>
          )}

          {/* Render Interactive Injection Sites */}
          {currentSites.map((site) => {
            const status = getSiteStatus(site.id, patientId);
            const isSelected = selectedSiteId === site.id;
            const fillColor = getSiteCategoryColor(status.category);

            return (
              <G
                key={site.id}
                onPress={() => {
                  if (!readOnly && onSelectSite) {
                    onSelectSite(site.id);
                  }
                }}
              >
                {/* Last injected site indicator ring */}
                {status.isLastInjectedSite && (
                  <Circle
                    cx={site.cx}
                    cy={site.cy}
                    r={site.radius + 6}
                    fill="none"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    strokeDasharray="3,2"
                  />
                )}

                {/* Selected highlight glow */}
                {isSelected && (
                  <Circle
                    cx={site.cx}
                    cy={site.cy}
                    r={site.radius + 4}
                    fill="none"
                    stroke={theme.colors.action.primary}
                    strokeWidth={3}
                  />
                )}

                {/* Main Site Target Circle */}
                <Circle
                  cx={site.cx}
                  cy={site.cy}
                  r={site.radius}
                  fill={fillColor}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />

                {/* Star / Dot indicator for last injected */}
                {status.isLastInjectedSite && (
                  <Circle cx={site.cx} cy={site.cy} r={3} fill="#FFFFFF" />
                )}
              </G>
            );
          })}
        </Svg>
      </View>

      {/* Selected Site Detail Card */}
      {selectedSiteDef && (
        <View style={styles.selectedSiteCard}>
          <View style={styles.selectedSiteHeader}>
            <View style={styles.siteInfoRow}>
              <View
                style={[
                  styles.colorDot,
                  {
                    backgroundColor: selectedStatus
                      ? getSiteCategoryColor(selectedStatus.category)
                      : "#9CA3AF",
                  },
                ]}
              />
              <AppText variant="bodyMd" weight="bold" color="primary">
                {selectedSiteDef.label}
              </AppText>
            </View>
            {selectedStatus?.isLastInjectedSite && (
              <View style={styles.lastBadge}>
                <AppIcon name="Star" size={12} color="#1D4ED8" />
                <AppText variant="captionSm" weight="bold" style={styles.lastBadgeText}>
                  آخرین محل تزریق
                </AppText>
              </View>
            )}
          </View>

          <AppText variant="captionMd" color="secondary" style={styles.siteStatusText}>
            {selectedStatus
              ? selectedStatus.daysAgo !== null
                ? `آخرین تزریق: ${toPersianDigits(selectedStatus.daysAgo)} روز پیش (${getSiteCategoryLabel(selectedStatus.category)})`
                : getSiteCategoryLabel(selectedStatus.category)
              : ""}
          </AppText>

          {selectedStatus?.lastMedicationName && (
            <AppText variant="captionSm" color="tertiary" style={styles.lastMedText}>
              {`داروی قبلی: ${selectedStatus.lastMedicationName}`}
            </AppText>
          )}
        </View>
      )}

      {/* Legend & Rotation Guide */}
      <View style={styles.legendContainer}>
        <AppText variant="captionSm" weight="bold" color="secondary" style={styles.legendTitle}>
          راهنمای سابقه محل تزریق:
        </AppText>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#EF4444" }]} />
            <AppText variant="captionSm" color="secondary">
              کمتر از ۱۴ روز پیش
            </AppText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#F97316" }]} />
            <AppText variant="captionSm" color="secondary">
              ۱۴ تا ۲۱ روز پیش
            </AppText>
          </View>
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#EAB308" }]} />
            <AppText variant="captionSm" color="secondary">
              ۳ تا ۸ هفته پیش
            </AppText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#22C55E" }]} />
            <AppText variant="captionSm" color="secondary">
              بیش از ۸ هفته پیش
            </AppText>
          </View>
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#9CA3AF" }]} />
            <AppText variant="captionSm" color="secondary">
              بدون سابقه ثبت‌شده
            </AppText>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendRing,
                { borderColor: "#3B82F6", borderWidth: 1.5 },
              ]}
            />
            <AppText variant="captionSm" color="secondary">
              آخرین تزریق ثبت‌شده
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      width: "100%",
      alignItems: "center",
      marginVertical: theme.spacing.md,
    },
    tabContainer: {
      flexDirection: "row-reverse",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.full,
      padding: 4,
      marginBottom: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tab: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
    },
    tabActive: {
      backgroundColor: theme.colors.background.primary,
      ...theme.shadows.xs,
    },
    mapCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      ...theme.shadows.xs,
    },
    selectedSiteCard: {
      width: "100%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      marginTop: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    selectedSiteHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    siteInfoRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    colorDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },
    lastBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#EFF6FF",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: "#BFDBFE",
    },
    lastBadgeText: {
      color: "#1D4ED8",
    },
    siteStatusText: {
      marginTop: theme.spacing.xs,
      textAlign: "right",
    },
    lastMedText: {
      marginTop: 2,
      textAlign: "right",
    },
    legendContainer: {
      width: "100%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      marginTop: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: theme.spacing.xs,
    },
    legendTitle: {
      textAlign: "right",
      marginBottom: 2,
    },
    legendRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    legendItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      flex: 1,
    },
    legendDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    legendRing: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },
  });
