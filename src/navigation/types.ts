import { NavigatorScreenParams } from "@react-navigation/native";
import { Routes } from "./routes";

export type AuthStackParamList = {
  [Routes.Auth.Login]: undefined;
  [Routes.Auth.Register]: undefined;
  [Routes.Auth.ForgotPassword]: undefined;
};

export type HomeStackParamList = {
  [Routes.Home.Dashboard]: undefined;
  [Routes.Home.Notifications]: undefined;
};

export type MedicationStackParamList = {
  [Routes.Medications.List]: undefined;

  [Routes.Medications.Detail]: {
    medicationId: string;
  };

  [Routes.Medications.Add]: undefined;

  [Routes.Medications.Edit]: {
    medicationId: string;
  };
};

export type ProfileStackParamList = {
  [Routes.Profile.ProfileHome]: undefined;
  [Routes.Profile.Settings]: undefined;
  [Routes.Profile.Theme]: undefined;
};

export type MainTabParamList = {
  [Routes.Tabs.Home]: NavigatorScreenParams<HomeStackParamList>;
  [Routes.Tabs.Medications]: NavigatorScreenParams<MedicationStackParamList>;
  [Routes.Tabs.Profile]: NavigatorScreenParams<ProfileStackParamList>;
};

export type RootStackParamList = {
  [Routes.Root.Auth]: NavigatorScreenParams<AuthStackParamList>;
  [Routes.Root.Main]: NavigatorScreenParams<MainTabParamList>;
  [Routes.Root.Onboarding]: undefined;
};
