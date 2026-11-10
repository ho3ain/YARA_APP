import { apiClient } from "@/src/lib/api/client";
import type {
  DirectoryFilters,
  ProfessionalPage,
  PublicProfessional,
} from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const fail = (): never => {
  throw new Error("پاسخ فهرست متخصصان با قرارداد سرویس سازگار نیست.");
};
export function parseProfessional(value: unknown): PublicProfessional {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !UUID.test(value.id) ||
    !["doctor", "pharmacist"].includes(String(value.role)) ||
    value.identity_verified !== true ||
    value.claims_source !== "self_declared"
  )
    return fail();
  for (const key of [
    "display_name",
    "license_number",
    "headline",
    "about",
    "city",
    "practice_address",
  ])
    if (typeof value[key] !== "string") return fail();
  for (const key of ["specialties", "skills", "languages"])
    if (
      !Array.isArray(value[key]) ||
      !value[key].every((item) => typeof item === "string")
    )
      return fail();
  for (const key of ["experience", "education", "awards"])
    if (
      !Array.isArray(value[key]) ||
      !value[key].every(
        (entry) =>
          isRecord(entry) &&
          ["title", "organization", "period", "description"].every(
            (field) => typeof entry[field] === "string",
          ),
      )
    )
      return fail();
  for (const key of ["avatar_url", "banner_url"])
    if (
      value[key] !== null &&
      (typeof value[key] !== "string" ||
        !/^\/professionals\/[0-9a-f-]+\/media\/(avatar|banner)\?v=\d+$/i.test(
          value[key],
        ))
    )
      return fail();
  if (
    !isRecord(value.consultation) ||
    value.consultation.direct_booking_enabled !== false ||
    value.consultation.provider_selection_enabled !== false
  )
    return fail();
  return value as PublicProfessional;
}
export async function getProfessionals(
  filters: DirectoryFilters,
  page: number,
  signal?: AbortSignal,
): Promise<ProfessionalPage> {
  const { data } = await apiClient.get<unknown>("/professionals", {
    params: { ...filters, page, limit: 20 },
    signal,
  });
  if (
    !isRecord(data) ||
    !Array.isArray(data.items) ||
    !Number.isInteger(data.total) ||
    Number(data.total) < 0 ||
    data.page !== page ||
    data.limit !== 20
  )
    return fail();
  return {
    items: data.items.map(parseProfessional),
    total: Number(data.total),
    page,
    limit: 20,
  };
}
export async function getProfessional(
  id: string,
  signal?: AbortSignal,
): Promise<PublicProfessional> {
  if (!UUID.test(id)) return fail();
  const { data } = await apiClient.get<unknown>(`/professionals/${id}`, {
    signal,
  });
  return parseProfessional(data);
}
/** Server-origin media only; no arbitrary remote URLs from a canonical avatar column. */
export function professionalMediaUri(path: string | null): string | undefined {
  if (
    !path ||
    !/^\/professionals\/[0-9a-f-]+\/media\/(avatar|banner)\?v=\d+$/i.test(path)
  )
    return undefined;
  try {
    const base = apiClient.defaults.baseURL;
    if (!base || !/^https?:\/\//i.test(base)) return undefined;
    return new URL(`${base.replace(/\/+$/, "")}${path}`).toString();
  } catch {
    return undefined;
  }
}
