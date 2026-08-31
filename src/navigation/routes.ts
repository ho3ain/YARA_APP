/**
 * Route contract — single source of truth for every route name in the app.
 *
 * Rules:
 *  - Every navigator declares its screens with these constants (no raw strings).
 *  - Every `navigation.navigate(...)` call must use these constants (no raw strings).
 *  - A route is only valid if it is defined in the navigator's ParamList AND
 *    mounted as a <Stack.Screen> in the live navigation tree.
 *
 *  ⚠️ PHASE RULE (read before adding any navigate() call):
 *  Root.Loading / Root.Auth / Root.Pin / Root.Account / Root.CareNetwork /
 *  Root.Main are PHASE ROUTES — each is mounted ONLY while its phase is
 *  active (see RootNavigator). Navigating to a phase route that is not
 *  mounted in the current phase is a runtime error
 *  ("The action 'NAVIGATE' ... was not handled by any navigator").
 *  Phase transitions (login success, onboarding completion, logout, PIN
 *  lock/unlock) are STORE-DRIVEN: update the auth/account/pin store and
 *  RootNavigator re-keys itself to the new phase. NEVER call
 *  navigate(Routes.Root.Main) etc. from a screen — the phase switch renders
 *  the correct navigator automatically.
 *  (React Navigation: "If you're using conditional rendering, navigation
 *   will happen automatically and you shouldn't navigate manually.")
 *
 * Hierarchy (Phase 2 v3, post auth/account redesign):
 *
 *   RootNavigator
 *    ├── Root.Loading      (session restore in progress)
 *    ├── Root.Auth         (AuthNavigator: Login / Register / ForgotPassword)
 *    ├── Root.Pin          (app PIN lock)
 *    ├── Root.Account      (AccountStackNavigator: Onboarding, Create*, Edit*, Home, Settings, Theme)
 *    ├── Root.CareNetwork  (CareNetworkStackNavigator: connections)
 *    └── Root.Main         (BottomTabs: Today / Progress / Support / Treatment)
 */
export const Routes = {
  Root: {
    Loading: "Root.Loading",
    Auth: "Root.Auth",
    Pin: "Root.Pin",
    Account: "Root.Account",
    CareNetwork: "Root.CareNetwork",
    Main: "Root.Main",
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
    Calendar: "Today.Calendar",
    ReminderDetail: "Today.ReminderDetail",
    MeasurementEntry: "Today.MeasurementEntry",
    ActivityEntry: "Today.ActivityEntry",
    SymptomEntry: "Today.SymptomEntry",
    Messages: "Today.Messages",
  },

  Progress: {
    Home: "Progress.Home",
    /** Layout editing (hide/show cards). Bottom tab bar is hidden here. */
    Customize: "Progress.Customize",
    /** "Export as PDF" flow (person → email → month → send). */
    ExportPdf: "Progress.ExportPdf",
    /** "View online": issue/revoke a 6-digit code, or enter one. */
    OnlineView: "Progress.OnlineView",
    /** Read-only dashboard opened through a redeemed share code. */
    GrantedView: "Progress.GrantedView",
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

    SelectMeasurement: "Treatment.SelectMeasurement",
    MeasurementConfiguration: "Treatment.MeasurementConfiguration",
    MeasurementRecipient: "Treatment.MeasurementRecipient",

    SelectActivity: "Treatment.SelectActivity",
    ActivityRecipient: "Treatment.ActivityRecipient",

    SelectSymptom: "Treatment.SelectSymptom",
    SymptomRecipient: "Treatment.SymptomRecipient",
  },

  Reminder: {
    // Shared (measurement / activity / mood) reminder flow
    Pattern: "Reminder.Pattern",
    Details: "Reminder.Details",
    Review: "Reminder.Review",

    // Medication wizard (7 steps)
    Frequency: "Reminder.Frequency",
    Advanced: "Reminder.Advanced",
    MedicationDetails: "Reminder.MedicationDetails",
    Inventory: "Reminder.Inventory",
    MedicationReview: "Reminder.MedicationReview",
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
