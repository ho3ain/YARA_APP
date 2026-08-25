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
    MedicationCondition: "Treatment.MedicationCondition",
  },

  Reminder: {
    Pattern: "Reminder.Pattern",
    AdvancedPattern: "Reminder.AdvancedPattern",
    Details: "Reminder.Details",
    Review: "Reminder.Review",
  },

  // Account — Phase 2 v3 (replaces old Profile.*)
  Account: {
    Onboarding: "Account.Onboarding",
    CreatePatient: "Account.CreatePatient",
    EditPatient: "Account.EditPatient",
    CreateCaregiver: "Account.CreateCaregiver",
    EditCaregiver: "Account.EditCaregiver",
    Home: "Account.Home",
    Settings: "Account.Settings",
    Theme: "Account.Settings.Theme",
  },

  // Connection — Phase 2 v3 (Generic)
  CareNetwork: {
    Home: "CareNetwork.Home",
    Permissions: "CareNetwork.Permissions",
    Code: "CareNetwork.Code",
    EnterCode: "CareNetwork.EnterCode",
    ScanQR: "CareNetwork.ScanQR",
    Confirmation: "CareNetwork.Confirmation",
    Detail: "CareNetwork.Detail",
    EditPermissions: "CareNetwork.EditPermissions",
  },
} as const;

export type RoutesType = typeof Routes;
