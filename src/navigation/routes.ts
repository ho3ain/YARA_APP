export const Routes = {
  Root: {
    Auth: "Root.Auth",
    Main: "Root.Main",
    Onboarding: "Root.Onboarding",
  },

  Tabs: {
    Today: "Tabs.Today",
    Progress: "Tabs.Progress",
    Support: "Tabs.Support",
    Treatment: "Tabs.Treatment",
  },

  Auth: {
    Login: "Auth.Login",
    Register: "Auth.Register",
    ForgotPassword: "Auth.ForgotPassword",
  },

  Today: {
    Home: "Today.Home",
  },

  Progress: {
    Home: "Progress.Home",
  },

  Support: {
    Home: "Support.Home",
  },

  Treatment: {
    Home: "Treatment.Home",
    Settings: "Treatment.Settings",
    ItemDetail: "Treatment.ItemDetail",
    SelectMedication: "Treatment.SelectMedication",
    MedicationRecipient: "Treatment.MedicationRecipient",
    AddCareRecipient: "Treatment.AddCareRecipient",
    SelectMedicationUnit: "Treatment.SelectMedicationUnit",
    MedicationReminderFrequency: "Treatment.MedicationReminderFrequency",
    MedicationReminderDetails: "Treatment.MedicationReminderDetails",
    MedicationReminderAdvancedOptions:
      "Treatment.MedicationReminderAdvancedOptions",
    MedicationReminderReview: "Treatment.MedicationReminderReview",
  },

  Profile: {
    ProfileHome: "Profile.Home",
    Settings: "Profile.Settings",
    Theme: "Profile.Theme",
  },
} as const;

export type RoutesType = typeof Routes;
