import type { NavigatorScreenParams } from "@react-navigation/native";
import { TreatmentSectionId } from "../features/treatment/types/treatment.types";
import { Routes } from "./routes";

export type MedicationType =
  | "pill"
  | "capsule"
  | "syrup"
  | "injection"
  | "drop"
  | "cream"
  | "other";

export type AuthStackParamList = {
  [Routes.Auth.Login]: undefined;
  [Routes.Auth.Register]: undefined;
  [Routes.Auth.ForgotPassword]: undefined;
};

export type TodayStackParamList = {
  [Routes.Today.Home]: undefined;
};

export type ProgressStackParamList = {
  [Routes.Progress.Home]: undefined;
};

export type SupportStackParamList = {
  [Routes.Support.Home]: undefined;
};

export type TreatmentStackParamList = {
  [Routes.Treatment.Home]: undefined;

  [Routes.Treatment.Settings]: undefined;

  [Routes.Treatment.ItemDetail]: {
    sectionId: TreatmentSectionId;
    itemId: string;
  };

  [Routes.Treatment.SelectMedication]: undefined;

  [Routes.Treatment.MedicationRecipient]: {
    medicationId?: string;
    medicationName: string;
    medicationType?: MedicationType;
    isCustom: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
  };

  [Routes.Treatment.AddCareRecipient]: {
    medicationId?: string;
    medicationName: string;
    medicationType?: MedicationType;
    isCustom: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
  };

  [Routes.Treatment.SelectMedicationUnit]: {
    medicationName: string;
    medicationId?: string;
    medicationType?: MedicationType;
    isCustom: boolean;
  };

  [Routes.Treatment.MedicationCondition]: {
    medicationId?: string;
    medicationName: string;
    isCustom: boolean;
    recipientId: string;
    recipientName: string;
  };

  "Treatment.SelectMeasurement": undefined;

  "Treatment.MeasurementConfiguration": {
    definitionId: string;
    displayName: string;
    valueType: string;
    defaultUnitCode: string;
    allowedUnitCodes: string[];
    supportsGoal: boolean;
  };

  "Treatment.MeasurementRecipient": {
    measurementDetails: any;
  };

  "Treatment.SelectActivity": undefined;

  "Treatment.ActivityRecipient": {
    activityDetails: any;
  };

  "Treatment.SelectSymptom": undefined;

  "Treatment.SymptomRecipient": {
    symptomDetails: any;
  };

  /**
   * Reminder Flow Entry
   * بعد از انتخاب medication و recipient
   */
  [Routes.Reminder.Pattern]: {
    targetType: "medication" | "measurement" | "activity" | "mood";
    medicationId?: string;
    medicationName?: string;
    isCustom?: boolean;
    recipientId?: string;
    recipientName?: string;
    conditionState?: 'CATALOG' | 'PREFER_NOT_TO_SAY' | 'OTHER';
    conditionId?: string;
    conditionCustom?: string;
    measurementDetails?: any;
    activityDetails?: any;
    symptomDetails?: any;
  };

  [Routes.Reminder.AdvancedPattern]: undefined;

  [Routes.Reminder.Details]: undefined;

  [Routes.Reminder.Review]: undefined;
};

// ============== Account (Phase 2 v3) ==============
export type AccountStackParamList = {
  [Routes.Account.Onboarding]: undefined;
  [Routes.Account.CreatePatient]: undefined;
  [Routes.Account.EditPatient]: undefined;
  [Routes.Account.CreateCaregiver]: undefined;
  [Routes.Account.EditCaregiver]: undefined;
  [Routes.Account.Home]: undefined;
  [Routes.Account.Settings]: undefined;
  [Routes.Account.Theme]: undefined;
};

// ============== CareNetwork / Connection (Phase 2 v3) ==============
export type CareNetworkStackParamList = {
  [Routes.CareNetwork.Home]: undefined;
  [Routes.CareNetwork.Permissions]: undefined;
  [Routes.CareNetwork.Code]: {
    connectionRequestId: string;
    code: string;
    qrRef: string;
    expiresAt: string;
  };
  [Routes.CareNetwork.EnterCode]: undefined;
  [Routes.CareNetwork.ScanQR]: undefined;
  [Routes.CareNetwork.Confirmation]: {
    lookupResult: string;
  };
  [Routes.CareNetwork.Detail]: { connectionId: string };
  [Routes.CareNetwork.EditPermissions]: { connectionId: string };
};

export type MainTabParamList = {
  [Routes.Tabs.Today]: NavigatorScreenParams<TodayStackParamList>;
  [Routes.Tabs.Progress]: NavigatorScreenParams<ProgressStackParamList>;
  [Routes.Tabs.Support]: NavigatorScreenParams<SupportStackParamList>;
  [Routes.Tabs.Treatment]: NavigatorScreenParams<TreatmentStackParamList>;
};

export type RootStackParamList = {
  [Routes.Root.Auth]: NavigatorScreenParams<AuthStackParamList>;
  [Routes.Root.Main]: NavigatorScreenParams<MainTabParamList>;
  [Routes.Root.Onboarding]: undefined;
};
