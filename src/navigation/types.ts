import type { SupportContextPage } from "@/src/lib/api/endpoints/support";

import type { NavigatorScreenParams } from "@react-navigation/native";
import { TreatmentSectionId } from "../features/treatment/types/treatment.types";
import { Routes } from "./routes";
import type { CareRecipient } from "../features/treatment/components/CareRecipientSelector";

export type MedicationType =
  "pill" | "capsule" | "syrup" | "injection" | "drop" | "cream" | "other";

export type AuthStackParamList = {
  [Routes.Auth.Login]: undefined;
  [Routes.Auth.Register]: undefined;
  [Routes.Auth.ForgotPassword]: undefined;
};

/**
 * Mood & Symptoms entry. Every field is optional because the same screen
 * serves a reminder occurrence and a manual entry: an occurrence supplies
 * its plan/patient and may pre-select that plan's symptoms, while a manual
 * entry supplies at most the active patient.
 */
export interface SymptomEntryRouteParams {
  occurrenceId?: string;
  metadata?: {
    title?: string;
    symptoms?: { id: string; name: string }[];
  } | null;
  patientId?: string;
  planId?: string | null;
}

export type TodayStackParamList = {
  [Routes.Today.Home]: undefined;

  [Routes.Today.Calendar]: undefined;

  [Routes.Today.ReminderDetail]: {
    occurrenceId: string;
    /** Optional context from a notification; local records take precedence. */
    patientId?: string;
    /** Optional local ISO date YYYY-MM-DD for the day the occurrence belongs to. */
    localDate?: string;
  };

  [Routes.Today.MeasurementEntry]: {
    occurrenceId: string;
    metadata: any;
    patientId: string;
    localDate?: string;
  };

  [Routes.Today.ActivityEntry]: {
    occurrenceId: string;
    metadata: any;
    patientId: string;
    planId: string;
    localDate?: string;
  };

  [Routes.Today.SymptomEntry]: SymptomEntryRouteParams | undefined;

  [Routes.Today.Messages]: undefined;
};

export type ContentStackParamList = {
  [Routes.Content.ForYou]: { focusArticleId?: string } | undefined;

  /** A single article, read. The id is the backend's, never a slug guess. */
  [Routes.Content.Article]: { articleId: string };

  [Routes.Content.Saved]: undefined;

  /** The reader's own journeys: active enrolments plus what is due today. */
  [Routes.Content.Journeys]: undefined;

  [Routes.Content.Journey]: { journeyId: string };
};

export type CommunityStackParamList = {
  [Routes.Community.Discovery]: undefined;
  [Routes.Community.Feed]: { selectedTag?: string | null; selectedTagName?: string | null } | undefined;
  [Routes.Community.Detail]: { communityId: string };
  [Routes.Community.PostDetail]: { postId: string };
  [Routes.Community.CreatePost]: { communityId: string };
  [Routes.Community.Moderation]: { communityId: string };
  [Routes.Community.Notifications]: { communityId: string };
  [Routes.Community.Preferences]: undefined;
  [Routes.Community.HashtagDetail]: { slug: string };
  [Routes.Community.TopicDetail]: { topicId: string };
  [Routes.Community.SuggestedDoctors]: undefined;
  [Routes.Community.Search]: undefined;
  [Routes.Community.SearchResults]: { query?: string; topicId?: string; topicTitle?: string; hashtag?: string; category?: string } | undefined;
  [Routes.Community.Taxonomy]: undefined;
};

export type ProgressStackParamList = {
  [Routes.Progress.Home]: undefined;

  /** Detailed intake history for a specific medication grouped by month. */
  [Routes.Progress.MedicationDetail]: {
    patientId?: string;
    patientMedicationId: string;
    medicationName: string;
    dosageForm?: string | null;
    appearanceIcon?: string | null;
    appearanceColor?: string | null;
  };

  /** Detailed history for a measurement grouped by month. */
  [Routes.Progress.MeasurementDetail]: {
    patientId?: string;
    measurementId: string;
    title: string;
    unitCode?: string;
    currentValue?: string;
  };

  /** Detailed history for an activity grouped by month. */
  [Routes.Progress.ActivityDetail]: {
    patientId?: string;
    activityId: string;
    title: string;
    durationMinutes?: number;
    unitCode?: string;
  };

  /** Optional subject override; defaults to the person selected on the dashboard. */
  [Routes.Progress.Customize]: { patientId?: string } | undefined;

  [Routes.Progress.ExportPdf]: { patientId?: string } | undefined;

  [Routes.Progress.OnlineView]:
    { patientId?: string; openRedeem?: boolean } | undefined;

  /** Requires the code that was just redeemed — there is no session token. */
  [Routes.Progress.GrantedView]: { code: string };
};

export type SupportStackParamList = {
  /**
   * No params (OPS-050): contextual `topicId` entry pointed at the deleted
   * bundled help corpus; the FAQ source is now the CONTENT platform and no
   * screen ever navigated here with a topic id.
   */
  [Routes.Support.Home]: undefined;

  /** The full help center reached from «خدمات بیشتر → پشتیبانی». */
  [Routes.Support.Center]: undefined;

  /** OPS-063 — «تیکت‌های من». */
  [Routes.Support.Tickets]: undefined;

  /** OPS-063 — one ticket's customer-visible thread. */
  [Routes.Support.TicketDetail]: { ticketId: string };

  /**
   * OPS-063 — «گزارش مشکل». `contextPage` is the additive OPS-063
   * provenance hint (backend CHECK-pinned six-value vocabulary); it is
   * OPTIONAL and only sent when an origin screen carries one.
   */
  [Routes.Support.CreateTicket]: { contextPage?: SupportContextPage };
};

export type TreatmentStackParamList = {
  [Routes.Treatment.Home]: undefined;

  [Routes.Treatment.Settings]: undefined;
  // The treatment settings hub opens these same destinations within its stack.
  [Routes.Settings.Appearance]: undefined;
  [Routes.Settings.Preferences]: undefined;
  [Routes.Settings.Notifications]: undefined;
  [Routes.Settings.Security]: undefined;
  [Routes.Settings.Consents]: undefined;
  [Routes.Settings.Data]: undefined;
  [Routes.Settings.Health]: undefined;

  [Routes.Treatment.ItemDetail]: {
    sectionId: TreatmentSectionId;
    itemId: string;
  };

  /** Focused medication-management editors; the durable local id is the key. */
  [Routes.Treatment.MedicationInformation]: { localId: string };

  [Routes.Treatment.MedicationIntakeAdvice]: { localId: string };

  [Routes.Treatment.MedicationInventoryManagement]: { localId: string };

  [Routes.Treatment.MedicationReminderSettings]: { localId: string };

  [Routes.Treatment.SelectMedication]: { patientId?: string } | undefined;

  [Routes.Treatment.MedicationRecipient]: {
    medicationId?: string;
    medicationName: string;
    medicationType?: MedicationType;
    isCustom: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
    medicationDosageForm?: string | null;
    patientId?: string;
    /** Set when returning from AddCareRecipient with a fresh recipient. */
    newRecipient?: CareRecipient;
  };

  [Routes.Treatment.AddCareRecipient]: {
    medicationId?: string;
    medicationName?: string;
    medicationType?: MedicationType;
    isCustom?: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
    medicationDosageForm?: string | null;
    returnFlow?: "measurement" | "activity" | "mood" | "booking";
    measurementDetails?: any;
    activityDetails?: any;
    symptomDetails?: any;
    bookingParams?: any;
    patientId?: string;
  };

  // Care Network connection flow accessible from treatment
  [Routes.CareNetwork.Permissions]: undefined;
  [Routes.CareNetwork.Code]: {
    connectionRequestId: string;
    code: string;
    qrRef: string;
    expiresAt: string;
    alias?: string;
    relationship?: string;
  };
  [Routes.CareNetwork.EnterCode]: undefined;
  [Routes.CareNetwork.ScanQR]: undefined;
  [Routes.CareNetwork.Confirmation]: {
    lookupResult: string;
  };

  [Routes.Treatment.SelectMedicationUnit]: {
    medicationName: string;
    medicationId?: string;
    medicationType?: MedicationType;
    isCustom: boolean;
  };

  [Routes.Treatment.MedicationCondition]: {
    // Optional since the medication wizard: the wizard store (step 6) is
    // the source of truth for the condition selection.
    medicationId?: string;
    medicationName?: string;
    isCustom?: boolean;
    recipientId?: string;
    recipientName?: string;
  };

  [Routes.Treatment.MedicationConditionSearch]: undefined;

  [Routes.Treatment.SelectMeasurement]: undefined;

  [Routes.Treatment.MeasurementConfiguration]: {
    definitionId?: string;
    displayName?: string;
    valueType?: string;
    defaultUnitCode?: string;
    allowedUnitCodes?: string[];
    supportsGoal?: boolean;
    isCustom?: boolean;
    recipientId?: string;
    recipientName?: string;
  };

  [Routes.Treatment.MeasurementRecipient]: {
    measurementDetails: any;
    newRecipient?: CareRecipient;
  };

  [Routes.Treatment.MeasurementDetail]: {
    itemId: string;
  };

  [Routes.Treatment.SelectActivity]: undefined;

  [Routes.Treatment.ActivityRecipient]: {
    activityDetails: any;
    newRecipient?: CareRecipient;
  };

  [Routes.Treatment.ActivityDetail]: {
    itemId: string;
  };

  [Routes.Treatment.SelectSymptom]: undefined;

  [Routes.Treatment.SymptomRecipient]: {
    symptomDetails?: any;
    newRecipient?: CareRecipient;
  };

  [Routes.Treatment.SymptomEntry]: SymptomEntryRouteParams | undefined;

  [Routes.Treatment.SymptomDetail]: {
    itemId: string;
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
    conditionState?: "CATALOG" | "PREFER_NOT_TO_SAY" | "OTHER";
    conditionId?: string;
    conditionCustom?: string;
    measurementDetails?: any;
    activityDetails?: any;
    symptomDetails?: any;
  };

  [Routes.Reminder.Details]: undefined;

  [Routes.Reminder.Review]: undefined;

  /**
   * Medication wizard — the draft lives in `medicationWizardStore`, so the
   * wizard routes carry no params (state survives back-nav / caregiver
   * return by construction).
   */
  [Routes.Reminder.Frequency]: undefined;

  [Routes.Reminder.Advanced]: undefined;

  [Routes.Reminder.MedicationDetails]: undefined;

  [Routes.Reminder.Inventory]: undefined;

  [Routes.Reminder.MedicationReview]: undefined;
};

// ============== Account (Phase 2 v3) ==============
/**
 * The account / profile area. This navigator is mounted twice by design, never
 * simultaneously: as `Root.Account` while the onboarding phase is active, and as
 * the Profile bottom tab once onboarding is done (`Account.Home` is its initial
 * route, so the tab opens on the hub).
 */
export type AccountStackParamList = {
  [Routes.Account.Onboarding]: undefined;
  /** Phase 8: optional connection question — the last onboarding step. */
  [Routes.Account.ConnectOptional]: undefined;
  [Routes.Account.CreatePatient]: undefined;
  [Routes.Account.EditPatient]: undefined;
  [Routes.Account.CreateCaregiver]: undefined;
  [Routes.Account.EditCaregiver]: undefined;
  /** The Profile hub — identity, progress, settings, Pro. */
  [Routes.Account.Home]: undefined;
  [Routes.Account.Followed]: undefined;
  [Routes.Account.AppointmentsHub]: undefined;
  [Routes.Account.MedicalRecordsHub]: undefined;
  [Routes.Account.Details]: undefined;
  [Routes.Account.Settings]: undefined;
  [Routes.Settings.Hub]: undefined;
  [Routes.Settings.Appearance]: undefined;
  [Routes.Settings.Preferences]: undefined;
  [Routes.Settings.Notifications]: undefined;
  [Routes.Settings.Security]: undefined;
  [Routes.Settings.Consents]: undefined;
  [Routes.Settings.Data]: undefined;
  [Routes.Settings.Health]: undefined;
  /**
   * Salamat Pro landing. Lives in this stack (rather than its own) because the
   * hub is its only host — the same way `Reminder.*` screens live inside the
   * treatment stack.
   */
  [Routes.Pro.Landing]: undefined;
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
    alias?: string;
    relationship?: string;
  };
  [Routes.CareNetwork.EnterCode]: undefined;
  [Routes.CareNetwork.ScanQR]: undefined;
  [Routes.CareNetwork.Confirmation]: {
    lookupResult: string;
  };
  [Routes.CareNetwork.Detail]: { connectionId: string };
  [Routes.CareNetwork.EditPermissions]: { connectionId: string };
  [Routes.CareNetwork.ManageRequests]: undefined;
  [Routes.CareNetwork.Tasks]: { patientId?: string } | undefined;
  [Routes.CareNetwork.TaskDetail]: { taskId: string };
  [Routes.CareNetwork.Activity]: { connectionId: string };
  [Routes.CareNetwork.Report]: undefined;
  [Routes.CareNetwork.NotificationSettings]: undefined;
  [Routes.CareNetwork.Handovers]: undefined;
  [Routes.CareNetwork.Calendar]: undefined;

  // Treatment & Reminder wizard screens for Care Tasks
  [Routes.Treatment.SelectMedication]: { patientId?: string } | undefined;
  [Routes.Treatment.MedicationRecipient]: {
    medicationId?: string;
    medicationName: string;
    medicationType?: MedicationType;
    isCustom: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
    medicationDosageForm?: string | null;
    patientId?: string;
    newRecipient?: CareRecipient;
  };
  [Routes.Treatment.AddCareRecipient]: {
    medicationId?: string;
    medicationName?: string;
    medicationType?: MedicationType;
    isCustom?: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
    medicationDosageForm?: string | null;
    returnFlow?: "measurement" | "activity" | "mood" | "booking";
    measurementDetails?: any;
    activityDetails?: any;
    symptomDetails?: any;
    bookingParams?: any;
    patientId?: string;
  };
  [Routes.Treatment.SelectMedicationUnit]: {
    medicationName: string;
    medicationId?: string;
    medicationType?: MedicationType;
    isCustom: boolean;
    patientId?: string;
  };
  [Routes.Treatment.MedicationCondition]: {
    medicationId?: string;
    medicationName?: string;
    isCustom?: boolean;
    recipientId?: string;
    recipientName?: string;
    patientId?: string;
  };
  [Routes.Treatment.MedicationConditionSearch]: undefined;
  [Routes.Reminder.Frequency]: undefined;
  [Routes.Reminder.Advanced]: undefined;
  [Routes.Reminder.MedicationDetails]: undefined;
  [Routes.Reminder.Inventory]: undefined;
  [Routes.Reminder.MedicationReview]: undefined;

  [Routes.Treatment.SelectMeasurement]: { patientId?: string } | undefined;
  [Routes.Treatment.MeasurementConfiguration]: {
    definitionId?: string;
    displayName?: string;
    valueType?: string;
    defaultUnitCode?: string;
    allowedUnitCodes?: string[];
    supportsGoal?: boolean;
    isCustom?: boolean;
    recipientId?: string;
    recipientName?: string;
    patientId?: string;
  };
  [Routes.Treatment.MeasurementRecipient]: {
    measurementDetails: any;
    newRecipient?: CareRecipient;
    patientId?: string;
  };
  [Routes.Treatment.SelectActivity]: { patientId?: string } | undefined;
  [Routes.Treatment.ActivityRecipient]: {
    activityDetails: any;
    newRecipient?: CareRecipient;
    patientId?: string;
  };
  [Routes.Treatment.SelectSymptom]: { patientId?: string } | undefined;
  [Routes.Treatment.SymptomRecipient]: {
    symptomDetails?: any;
    newRecipient?: CareRecipient;
    patientId?: string;
  };
  [Routes.Reminder.Pattern]: {
    targetType: "medication" | "measurement" | "activity" | "mood";
    medicationId?: string;
    medicationName?: string;
    isCustom?: boolean;
    recipientId?: string;
    recipientName?: string;
    conditionState?: "CATALOG" | "PREFER_NOT_TO_SAY" | "OTHER";
    conditionId?: string;
    conditionCustom?: string;
    measurementDetails?: any;
    activityDetails?: any;
    symptomDetails?: any;
    patientId?: string;
  };
  [Routes.Reminder.Details]: undefined;
  [Routes.Reminder.Review]: undefined;
};

// ============== Companion / Care Circle (spec §3, §5 pages 9/10/15/16) ==============
export type CompanionStackParamList = {
  [Routes.Companion.People]: undefined;
  [Routes.Companion.Home]: undefined;
  [Routes.Companion.Tasks]: undefined;
  [Routes.Companion.Report]: undefined;
  [Routes.Companion.Handovers]: undefined;
  [Routes.Companion.Calendar]: undefined;
};

// ============== Consultation / commerce (Support-tab gateway) ==============
export type ConsultationStackParamList = {
  [Routes.Consultation.Home]: undefined;
  [Routes.Consultation.NewCase]: undefined;
  [Routes.Consultation.IntakeWizard]: undefined;
  [Routes.Consultation.IntakeSession]: { sessionId: string };
  [Routes.Consultation.CareMatching]:
    | {
        initialMode?:
          | "SMART_INSTANT"
          | "SMART_SHORTLIST"
          | "SPECIFIC_PROVIDER"
          | "GUIDED_ROUTING"
          | "CONTINUITY_OF_CARE";
        targetProfileId?: string;
        intakeSessionId?: string;
      }
    | undefined;
  [Routes.Consultation.Booking]:
    | {
        provider_user_id?: string;
        doctor_name?: string;
        doctor_specialty?: string;
        doctor_avatar_url?: string | null;
        service_type_key?: string;
        location_id?: string;
        newRecipient?: CareRecipient;
      }
    | undefined;
  [Routes.Treatment.AddCareRecipient]?: {
    medicationId?: string;
    medicationName?: string;
    medicationType?: MedicationType;
    isCustom?: boolean;
    medicationUnit?: string;
    medicationUnitLabel?: string;
    medicationDosageForm?: string | null;
    returnFlow?: "measurement" | "activity" | "mood" | "booking";
    measurementDetails?: any;
    activityDetails?: any;
    symptomDetails?: any;
    bookingParams?: any;
    patientId?: string;
  };
  [Routes.Consultation.Checkout]: {
    bookingId: string;
    booking?: any;
    slot?: any;
    doctorName?: string;
    doctorSpecialty?: string;
    doctorAvatarUrl?: string | null;
    serviceTypeKey?: string;
    recipientName?: string;
    recipientId?: string;
    recipientRelationship?: string;
    locationName?: string;
    sessionDurationMinutes?: number;
    solarDateString?: string;
    timeString?: string;
  };
  [Routes.Consultation.AppointmentConfirmation]: {
    bookingId: string;
    bookingNumber?: string;
    doctorName?: string;
    doctorSpecialty?: string;
    doctorAvatarUrl?: string | null;
    serviceTitle?: string;
    serviceTypeKey?: string;
    patientName?: string;
    patientRelationship?: string;
    dateLabel?: string;
    timeLabel?: string;
    timeRangeLabel?: string;
    locationDisplay?: string;
    durationMinutes?: number;
    amountPaidTomans?: number;
    paymentReference?: string;
    paymentMethod?: "wallet" | "direct_gateway";
    isOnline?: boolean;
    startsAt?: string;
    endsAt?: string;
  };
  [Routes.Consultation.AppointmentPaymentFailed]: {
    bookingId: string;
    bookingNumber?: string;
    amountTomans: number;
    trackingCode: string;
    isWalletTopUp: boolean;
    paymentMethod: "wallet" | "direct_gateway" | "shaparak";
    reason?: string;
    doctorName?: string;
    doctorSpecialty?: string;
    doctorAvatarUrl?: string | null;
    serviceTitle?: string;
    serviceTypeKey?: string;
    dateLabel?: string;
    timeLabel?: string;
    isOnline?: boolean;
    startsAt?: string;
    endsAt?: string;
  };
  [Routes.Consultation.AppointmentDetail]: {
    bookingId: string;
    booking?: any;
    doctorName?: string;
    doctorSpecialty?: string;
    doctorAvatarUrl?: string | null;
    clinicName?: string;
    locationAddress?: string;
    serviceTitle?: string;
    patientName?: string;
    patientRelationship?: string;
    startsAt?: string;
    endsAt?: string;
    amountPaidTomans?: number;
    isOnline?: boolean;
  };
  [Routes.Consultation.DataSharingCenter]: undefined;
  [Routes.Consultation.Cases]: undefined;
  [Routes.Consultation.CaseDetail]: { caseId: string };
  [Routes.Consultation.SecureViewer]: {
    caseId: string;
    attachmentId?: string;
    mimeType?: string;
  };
  [Routes.Consultation.Wallet]: undefined;
  [Routes.Consultation.Plans]: undefined;
  [Routes.Consultation.Chat]: {
    conversationId: string;
    caseId: string;
    isClosed?: boolean;
  };
  [Routes.Consultation.Call]: {
    serviceCaseId: string;
    callType: "AUDIO" | "VIDEO";
  };
  [Routes.Consultation.ClinicalRecord]: {
    recordId: string;
    isProvider?: boolean;
  };
  [Routes.Consultation.Attachment]: {
    caseId: string;
  };
  [Routes.Consultation.FollowUp]: {
    serviceCaseId: string;
  };
  [Routes.Consultation.Referral]: {
    caseId: string;
    isProvider?: boolean;
  };
};

export type HealthHubsStackParamList = {
  [Routes.HealthHubs.Doctor]: undefined;
  [Routes.HealthHubs.Pharmacy]: undefined;
  [Routes.HealthHubs.Store]:
    | { q?: string; brand?: string; purpose?: "reference" | "interactions" }
    | undefined;
  [Routes.HealthHubs.MedicationInfo]: { medicationId: string };
  [Routes.HealthHubs.Pharmacies]: undefined;
  [Routes.HealthHubs.Specialties]: undefined;
  [Routes.HealthHubs.Deals]: undefined;
};

export type ProfessionalsStackParamList = {
  [Routes.Professionals.Directory]:
    { role?: "doctor" | "pharmacist"; specialty?: string } | undefined;
  [Routes.Professionals.Profile]: { profileId: string };
};

export type MainTabParamList = {
  [Routes.Tabs.Today]: NavigatorScreenParams<TodayStackParamList>;
  [Routes.Tabs.Explore]: NavigatorScreenParams<CommunityStackParamList>;
  [Routes.Tabs.Support]: NavigatorScreenParams<SupportStackParamList>;
  [Routes.Tabs.Treatment]: NavigatorScreenParams<TreatmentStackParamList>;
  /**
   * The Profile tab hosts the account stack: the hub (`Account.Home`) plus the
   * screens it opens — details, edit/create profile, settings, theme, Pro.
   * Progress is reached from the hub through `Root.Progress`.
   */
  [Routes.Tabs.Profile]: NavigatorScreenParams<AccountStackParamList>;
};

export type RootStackParamList = {
  [Routes.Root.HealthHubs]: NavigatorScreenParams<HealthHubsStackParamList>;
  [Routes.Root.Loading]: undefined;
  /** Phase 8 first-run intro (device-scoped). */
  [Routes.Root.Intro]: undefined;
  [Routes.Root.Auth]: NavigatorScreenParams<AuthStackParamList>;
  [Routes.Root.Pin]: undefined;
  [Routes.Root.Account]: NavigatorScreenParams<AccountStackParamList>;
  [Routes.Root.CareNetwork]: NavigatorScreenParams<CareNetworkStackParamList>;
  [Routes.Root.Companion]: NavigatorScreenParams<CompanionStackParamList>;
  /** Progress, opened from the Profile hub (it is no longer a bottom tab). */
  [Routes.Root.Progress]: NavigatorScreenParams<ProgressStackParamList>;
  /** Personalised content, opened from Today or from a slot inside an article. */
  [Routes.Root.Content]: NavigatorScreenParams<ContentStackParamList>;
  /** Consultation, opened ONLY from the Support tab gateway. */
  [Routes.Root.Consultation]: NavigatorScreenParams<ConsultationStackParamList>;
  [Routes.Root
    .Professionals]: NavigatorScreenParams<ProfessionalsStackParamList>;
  [Routes.Root.Community]: NavigatorScreenParams<CommunityStackParamList>;
  [Routes.Root.Notifications]: undefined;
  [Routes.Root.Main]: NavigatorScreenParams<MainTabParamList>;
};

/**
 * Global route contract: every route name that exists anywhere in the tree,
 * flattened into one param list.
 *
 * Used to type the global `navigationRef` (and cross-navigator navigations):
 * `navigate()` actions bubble up/down the navigator tree at runtime, so a
 * typed caller may target any route name that exists in the tree — this
 * composite type makes that contract explicit and typo-proof.
 */
export type GlobalRouteParamList = RootStackParamList &
  MainTabParamList &
  AuthStackParamList &
  TodayStackParamList &
  ProgressStackParamList &
  ContentStackParamList &
  CommunityStackParamList &
  SupportStackParamList &
  TreatmentStackParamList &
  AccountStackParamList &
  CareNetworkStackParamList &
  CompanionStackParamList &
  ConsultationStackParamList &
  ProfessionalsStackParamList &
  HealthHubsStackParamList;
