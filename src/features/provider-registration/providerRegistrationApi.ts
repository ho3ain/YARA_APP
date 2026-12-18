import { Platform } from "react-native";
import { apiClient } from "@/src/lib/api/client";

export const dimensions = [
  "identity",
  "credential",
  "qualification",
  "specialty",
  "subspecialty",
  "declared_area",
  "practice_location",
] as const;

export type Dimension = typeof dimensions[number];

export const HEALTHCARE_PROFESSIONS = [
  { code: "PR-MED", label_fa: "پزشکی و جراحی", reg: "سازمان نظام پزشکی" },
  { code: "PR-DEN", label_fa: "دندان‌پزشکی", reg: "سازمان نظام پزشکی" },
  { code: "PR-PHA", label_fa: "داروسازی بالینی و عمومی", reg: "سازمان غذا و دارو / نظام پزشکی" },
  { code: "PR-NUR", label_fa: "پرستاری و مراقبت‌های بالینی", reg: "سازمان نظام پرستاری" },
  { code: "PR-MID", label_fa: "مامایی و سلامت باروری", reg: "سازمان نظام پزشکی" },
  { code: "PR-PT", label_fa: "فیزیوتراپی و طب فیزیکی", reg: "سازمان نظام پزشکی" },
  { code: "PR-OT", label_fa: "کاردرمانی", reg: "سازمان نظام پزشکی" },
  { code: "PR-SLP", label_fa: "گفتاردرمانی و اختلالات بلع", reg: "سازمان نظام پزشکی" },
  { code: "PR-PSYCH", label_fa: "روان‌شناسی بالینی و سلامت", reg: "سازمان نظام روان‌شناسی و مشاوره" },
  { code: "PR-NUT", label_fa: "علوم تغذیه و رژیم‌درمانی بالینی", reg: "سازمان نظام پزشکی" },
  { code: "PR-MLT", label_fa: "علوم آزمایشگاهی بالینی", reg: "اداره امور آزمایشگاه‌ها / نظام پزشکی" },
  { code: "PR-MIT", label_fa: "فناوری تصویربرداری پزشکی", reg: "سازمان نظام پزشکی" },
  { code: "PR-OPT", label_fa: "بینایی‌سنجی (اپتومتری)", reg: "سازمان نظام پزشکی" },
  { code: "PR-AUD", label_fa: "شنوایی‌شناسی (ادیولوژی)", reg: "سازمان نظام پزشکی" },
  { code: "PR-PROSTH", label_fa: "ارتز و پروتز و ارتوپدی فنی", reg: "سازمان نظام پزشکی" },
  { code: "PR-EMT", label_fa: "فوریت‌های پزشکی و خدمات پیش‌بیمارستانی", reg: "سازمان اورژانس کشور / وزارت بهداشت" },
] as const;

export type HealthcareProfessionCode = typeof HEALTHCARE_PROFESSIONS[number]["code"];

export type ProviderClaim = {
  dimension: Dimension;
  value: string;
  document_ids: string[];
  catalog_entry_id?: string;
};

export type ProviderDraft = {
  first_name: string;
  last_name: string;
  profession_code: HealthcareProfessionCode;
  license_number: string;
  issuing_authority: string;
  claims: ProviderClaim[];
};

export type ProviderApplication = {
  application_id: string;
  provider_type: "doctor" | "pharmacist";
  state: string;
  version: number;
  revision: number;
  approved_revision: number | null;
  eligibility_status: string;
  draft: ProviderDraft;
  documents?: {
    document_id: string;
    dimension: Dimension;
    mime_type: string;
    size_bytes: number;
  }[];
  reviews?: {
    review_id: string;
    revision: number;
    new_state: string;
    reason: string;
    created_at: string;
  }[];
};

const path = "/provider-registration/me";

export const providerRegistrationApi = {
  initialize: async (): Promise<ProviderApplication> => (await apiClient.post(path)).data,
  read: async (): Promise<ProviderApplication> => (await apiClient.get(path)).data,
  save: async (version: number, draft: ProviderDraft): Promise<ProviderApplication> =>
    (await apiClient.patch(path, { expected_version: version, draft })).data,
  submit: async (version: number): Promise<ProviderApplication> =>
    (await apiClient.post(`${path}/submit`, { expected_version: version })).data,
  fetchProfessions: async () => (await apiClient.get("/provider/governance/professions")).data,
  submitLicense: async (payload: {
    profession_code: string;
    license_number: string;
    issuing_authority: string;
    issue_date?: string;
    expiry_date?: string;
    verification_document_url?: string;
  }) => (await apiClient.post("/provider/governance/licenses", payload)).data,
  upload: async (dimension: Dimension, version: number, uri: string) => {
    const form = new FormData();
    if (Platform.OS === "web") {
      const response = await fetch(uri);
      if (!response.ok) throw new Error("IMAGE_READ_FAILED");
      const blob = await response.blob();
      if (blob.size > 3 * 1024 * 1024) throw new Error("IMAGE_TOO_LARGE");
      form.append("file", blob, "evidence.jpg");
    } else {
      form.append("file", { uri, name: "evidence.jpg", type: "image/jpeg" } as unknown as Blob);
    }
    const result = await apiClient.post<{ document: { document_id: string }; version: number }>(
      `${path}/documents/${dimension}`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data", "If-Match": String(version) },
      }
    );
    return result.data;
  },
};

export function withEvidence(
  draft: ProviderDraft,
  dimension: Dimension,
  documentId: string
): ProviderDraft {
  const existing = draft.claims.find((claim) => claim.dimension === dimension);
  const ids = [...new Set([...(existing?.document_ids ?? []), documentId])];
  return {
    ...draft,
    claims: existing
      ? draft.claims.map((claim) => (claim === existing ? { ...claim, document_ids: ids } : claim))
      : [...draft.claims, { dimension, value: "", document_ids: ids }],
  };
}

export function canEditApplication(state: string): boolean {
  return state === "DRAFT" || state === "NEEDS_CORRECTION";
}
