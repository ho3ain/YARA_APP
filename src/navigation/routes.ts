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
 *  Root.Progress / Root.Main are PHASE ROUTES — each is mounted ONLY while its
 *  phase is active (see RootNavigator). Navigating to a phase route that is not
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
 * Hierarchy (Phase 2 v3 + Profile hub):
 *
 *   RootNavigator
 *    ├── Root.Loading      (session restore in progress)
 *    ├── Root.Intro        (Phase 8: first-run intro — device-scoped, pre-auth)
 *    ├── Root.Auth         (AuthNavigator: Login / Register / ForgotPassword)
 *    ├── Root.Pin          (app PIN lock)
 *    ├── Root.Account      (AccountStackNavigator: Onboarding, Create*, Edit*) —
 *    │                      mounted while the onboarding phase is active. During
 *    │                      "main" the same navigator IS the Profile tab, so it is
 *    │                      deliberately not mounted twice.
 *    ├── Root.CareNetwork  (CareNetworkStackNavigator: connections)
 *    ├── Root.Progress     (ProgressStackNavigator: health dashboard + its flows)
 *    │                      Opened from the Profile hub. Progress is no longer a
 *    │                      bottom tab, so it behaves as a full-screen flow —
 *    │                      exactly like Root.Account / Root.CareNetwork do.
 *    └── Root.Main         (BottomTabs: Today / Support / Treatment / Profile)
 */
export const Routes = {
  Root: {
    Loading: "Root.Loading",
    /** First-run three-screen intro — only before the first session on a device. */
    Intro: "Root.Intro",
    Auth: "Root.Auth",
    Pin: "Root.Pin",
    Account: "Root.Account",
    CareNetwork: "Root.CareNetwork",
    /** Care Circle — the «مراقبت از دیگران» companion flow (spec §3). */
    Companion: "Root.Companion",
    Progress: "Root.Progress",
    /** Full-screen personalised-content flow (see the `Content` group below). */
    Content: "Root.Content",
    /** Consultation / commerce — opened ONLY from the Support tab gateway. */
    Consultation: "Root.Consultation",
    Professionals: "Root.Professionals",
    HealthHubs: "Root.HealthHubs",
    Community: "Root.Community",
    Notifications: "Root.Notifications",
    Main: "Root.Main",
  },

  // Visual order for a Persian reader is right → left: Today, Explore, Support,
  // Treatment, Profile (see `mainTabs.ts` for the single source of truth).
  Tabs: {
    Today: "Tabs.Today",
    Explore: "Tabs.Explore",
    Support: "Tabs.Support",
    Treatment: "Tabs.Treatment",
    Profile: "Tabs.Profile",
  },

  HealthHubs: {
    Doctor: "HealthHubs.Doctor",
    Pharmacy: "HealthHubs.Pharmacy",
    Store: "HealthHubs.Store",
    MedicationInfo: "HealthHubs.MedicationInfo",
    Pharmacies: "HealthHubs.Pharmacies",
    Specialties: "HealthHubs.Specialties",
    Deals: "HealthHubs.Deals",
  },

  Professionals: {
    Directory: "Professionals.Directory",
    Profile: "Professionals.Profile",
  },

  Community: {
    Discovery: "Community.Discovery",
    Feed: "Community.Feed",
    Detail: "Community.Detail",
    PostDetail: "Community.PostDetail",
    CreatePost: "Community.CreatePost",
    Moderation: "Community.Moderation",
    Notifications: "Community.Notifications",
    Preferences: "Community.Preferences",
    HashtagDetail: "Community.HashtagDetail",
    TopicDetail: "Community.TopicDetail",
    SuggestedDoctors: "Community.SuggestedDoctors",
    Search: "Community.Search",
    SearchResults: "Community.SearchResults",
    Taxonomy: "Community.Taxonomy",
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

  /**
   * Health Progress — reached from the Profile hub (`Root.Progress`).
   *
   * The route names and the stack are unchanged from when Progress was a bottom
   * tab; only its entry point moved.
   */
  Progress: {
    Home: "Progress.Home",
    /** Medication detailed adherence and historical intake log (Month & Date grouped). */
    MedicationDetail: "Progress.MedicationDetail",
    /** Measurement detailed history log (Month & Date grouped). */
    MeasurementDetail: "Progress.MeasurementDetail",
    /** Activity detailed history log (Month & Date grouped). */
    ActivityDetail: "Progress.ActivityDetail",
    /** Layout editing (hide/show cards). */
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
    /** Full help/connection/ticket center behind the premium hub. */
    Center: "Support.Center",
    Tickets: "Support.Tickets",
    TicketDetail: "Support.TicketDetail",
    CreateTicket: "Support.CreateTicket",
  },

  /**
   * Personalised content — `Root.Content`, opened from Today and from anywhere a
   * slot points back into content. Not a bottom tab: content is a utility the reader
   * reaches from their day, not a destination that competes with the four tabs, and
   * the tab bar is fixed by product decision (امروز | خدمات | درمان | پروفایل).
   *
   * Reached with `navigationRef.navigate(Routes.Root.Content, { screen, params })`,
   * the way the Profile hub opens Progress, so the back stack returns to whatever
   * screen opened it instead of dropping the reader on Today.
   */
  Content: {
    ForYou: "Content.ForYou",
    Article: "Content.Article",
    Saved: "Content.Saved",
    Journeys: "Content.Journeys",
    Journey: "Content.Journey",
  },

  /**
   * Consultation — a single full-screen stack reached from the Support tab.
   * It is deliberately NOT a fifth bottom tab (product decision). Route names
   * follow the same `Routes.X.Y` contract as every other navigator.
   */
  Consultation: {
    Home: "Consultation.Home",
    NewCase: "Consultation.NewCase",
    IntakeWizard: "Consultation.IntakeWizard",
    IntakeSession: "Consultation.IntakeSession",
    CareMatching: "Consultation.CareMatching",
    Booking: "Consultation.Booking",
    Checkout: "Consultation.Checkout",
    AppointmentConfirmation: "Consultation.AppointmentConfirmation",
    AppointmentPaymentFailed: "Consultation.AppointmentPaymentFailed",
    AppointmentDetail: "Consultation.AppointmentDetail",
    DataSharingCenter: "Consultation.DataSharingCenter",
    Cases: "Consultation.Cases",
    CaseDetail: "Consultation.CaseDetail",
    SecureViewer: "Consultation.SecureViewer",
    Wallet: "Consultation.Wallet",
    Plans: "Consultation.Plans",
    Chat: "Consultation.Chat",
    Call: "Consultation.Call",
    ClinicalRecord: "Consultation.ClinicalRecord",
    Attachment: "Consultation.Attachment",
    FollowUp: "Consultation.FollowUp",
    Referral: "Consultation.Referral",
  },

  Treatment: {
    Home: "Treatment.Home",
    Settings: "Treatment.Settings",
    ItemDetail: "Treatment.ItemDetail",

    SelectMedication: "Treatment.SelectMedication",
    // Medication Details & Management — focused editors behind the four
    // tappable cards on the medication detail hub.
    MedicationInformation: "Treatment.MedicationInformation",
    MedicationIntakeAdvice: "Treatment.MedicationIntakeAdvice",
    MedicationInventoryManagement: "Treatment.MedicationInventoryManagement",
    MedicationReminderSettings: "Treatment.MedicationReminderSettings",
    MedicationRecipient: "Treatment.MedicationRecipient",
    AddCareRecipient: "Treatment.AddCareRecipient",
    SelectMedicationUnit: "Treatment.SelectMedicationUnit",
    MedicationCondition: "Treatment.MedicationCondition",
    MedicationConditionSearch: "Treatment.MedicationConditionSearch",

    SelectMeasurement: "Treatment.SelectMeasurement",
    MeasurementConfiguration: "Treatment.MeasurementConfiguration",
    MeasurementRecipient: "Treatment.MeasurementRecipient",
    MeasurementDetail: "Treatment.MeasurementDetail",

    SelectActivity: "Treatment.SelectActivity",
    ActivityRecipient: "Treatment.ActivityRecipient",
    ActivityDetail: "Treatment.ActivityDetail",

    SelectSymptom: "Treatment.SelectSymptom",
    SymptomRecipient: "Treatment.SymptomRecipient",
    SymptomEntry: "Treatment.SymptomEntry",
    SymptomDetail: "Treatment.SymptomDetail",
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
  // `Account.Home` is the Profile hub and the root screen of the Profile tab.
  Account: {
    Onboarding: "Account.Onboarding",
    /** Phase 8: the optional "connect to another account" question after personalization. */
    ConnectOptional: "Account.ConnectOptional",
    CreatePatient: "Account.CreatePatient",
    EditPatient: "Account.EditPatient",
    CreateCaregiver: "Account.CreateCaregiver",
    EditCaregiver: "Account.EditCaregiver",
    Home: "Account.Home",
    Followed: "Account.Followed",
    AppointmentsHub: "Account.AppointmentsHub",
    MedicalRecordsHub: "Account.MedicalRecordsHub",
    /** Read-only account facts + the quiet exits (care network, logout). */
    Details: "Account.Details",
    Settings: "Account.Settings",
  },

  /**
   * Settings surfaces (SET-001..014). The profile and treatment stacks both
   * host the details: their shared hub can open a page without changing tabs,
   * and returning from it stays in the stack where settings was entered.
   */
  Settings: {
    Hub: "Settings.Hub",
    Appearance: "Settings.Appearance",
    Preferences: "Settings.Preferences",
    Notifications: "Settings.Notifications",
    Security: "Settings.Security",
    Consents: "Settings.Consents",
    Data: "Settings.Data",
    Health: "Settings.Health",
  },

  /**
   * Salamat Pro — the entitlement surface.
   *
   * Only the informational landing exists in this build: there is no
   * subscription/billing backend (see `src/features/pro/state/proStore.ts`),
   * so there is deliberately no purchase/paywall route to point at yet.
   */
  Pro: {
    Landing: "Pro.Landing",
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
    ManageRequests: "CareNetwork.ManageRequests",
    // Care Circle (spec §5): shared tasks, relationship history, reports,
    // two-level notification settings — all inside the existing stack so no
    // current deep link or back behaviour changes.
    Tasks: "CareNetwork.Tasks",
    TaskDetail: "CareNetwork.TaskDetail",
    Activity: "CareNetwork.Activity",
    Report: "CareNetwork.Report",
    NotificationSettings: "CareNetwork.NotificationSettings",
    Handovers: "CareNetwork.Handovers",
    Calendar: "CareNetwork.Calendar",
  },

  /**
   * Companion («همراه») flow — the people who support a patient. Separate
   * root flow on purpose: companion mode must never be confused with the
   * account holder's own health space, and it must never become a fifth tab.
   */
  Companion: {
    People: "Companion.People",
    Home: "Companion.Home",
    Tasks: "Companion.Tasks",
    Report: "Companion.Report",
    Handovers: "Companion.Handovers",
    Calendar: "Companion.Calendar",
  },
} as const;

export type RoutesType = typeof Routes;
