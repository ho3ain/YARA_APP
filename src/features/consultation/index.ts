/** Consultation module public surface. */

export * from "./types";
export * from "./constants";
export * from "./copy";
export * from "./hooks";
export * from "./screens";
export { ConsultationGatewayCard } from "./components/ConsultationGatewayCard";
export { EmergencyNoticeBanner } from "./components/EmergencyNoticeBanner";
export { EntitlementsSummary } from "./components/EntitlementsSummary";
export { OpenDecisionsNotice } from "./components/OpenDecisionsNotice";
export { BackendPreconditionsNotice, BACKEND_PRECONDITIONS } from "./components/BackendPreconditionsNotice";
export { ConsultationSyncStatusChip } from "./components/ConsultationSyncStatusChip";
export { ServiceCatalogSection } from "./components/ServiceCatalogSection";
export { CaseCard } from "./components/CaseCard";
export { CaseStatusChip } from "./components/CaseStatusChip";
export { PaymentMethodSelector } from "./components/PaymentMethodSelector";
export {
  ConsultationError,
  ConsultationLoading,
  KeyValueRow,
  SectionHeader,
  UnavailableState,
} from "./components/primitives";
export { describeConsultationError, isDeterministicConsultationError } from "./utils/consultationErrors";
export * from "./utils/format";
export * from "./utils/guards";
export * from "./utils/records";
