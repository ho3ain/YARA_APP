/** Mirrors the allowlisted public contract, not /doctor|pharmacist/profile/me. */
export type ProfessionalRole = "doctor" | "pharmacist";
export type ResumeEntry = {
  title: string;
  organization: string;
  period: string;
  description: string;
};
export type PublicProfessional = {
  id: string;
  role: ProfessionalRole;
  display_name: string;
  license_number: string;
  identity_verified: boolean;
  headline: string;
  about: string;
  city: string;
  practice_address: string;
  specialties: string[];
  skills: string[];
  languages: string[];
  experience: ResumeEntry[];
  education: ResumeEntry[];
  awards: ResumeEntry[];
  avatar_url: string | null;
  banner_url: string | null;
  claims_source: "self_declared";
  consultation: {
    direct_booking_enabled: false;
    provider_selection_enabled: false;
  };
};
export type DirectoryFilters = {
  role: ProfessionalRole;
  q?: string;
  specialty?: string;
  city?: string;
};
export type ProfessionalPage = {
  items: PublicProfessional[];
  total: number;
  page: number;
  limit: number;
};
