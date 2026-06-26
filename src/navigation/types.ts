import type { CareRecipient } from "@/src/features/treatment/components/CareRecipientSelector";
import { ReminderFrequencyValue } from "@/src/features/treatment/constants/reminderFrequencyOptions";
import type { NavigatorScreenParams } from "@react-navigation/native";
import { TreatmentSectionId } from "../features/treatment/types/treatment.types";


import { Routes } from "./routes";

// تعریف تایپ دارو برای استفاده مجدد در پارامترها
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
    newRecipient?: CareRecipient;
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

  [Routes.Treatment.MedicationReminderFrequency]: {
    medicationId?: string;
    medicationName: string;
    medicationType?: MedicationType;
    isCustom: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
    recipientId?: string;
    recipientName?: string;
  };

  [Routes.Treatment.MedicationReminderDetails]: {
    medicationId?: string;
    medicationName: string;
    medicationType?: MedicationType;
    isCustom: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
    recipientId?: string;
    recipientName?: string;
    reminderFrequency: ReminderFrequencyValue;
  };
};

export type ProfileStackParamList = {
  [Routes.Profile.ProfileHome]: undefined;
  [Routes.Profile.Settings]: undefined;
  [Routes.Profile.Theme]: undefined;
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
