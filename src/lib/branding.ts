import type { CompanySettings } from "@/types";

/** Fallback when settings are not loaded yet (SSR / first paint). */
export const DEFAULT_COMPANY: Pick<
  CompanySettings,
  "name" | "tagline" | "email" | "logoBase64"
> = {
  name: "Your Company Pvt. Ltd.",
  tagline: "Business Management Demo",
  email: "info@demo.com",
};

export const PLATFORM_NAME = "Business Management System";
export const PLATFORM_TAGLINE = "GST billing · Inventory · Collections";
export const POWERED_BY = "Powered by Advora Labs";

export function getCompanyShortName(name: string, maxLen = 28): string {
  if (name.length <= maxLen) return name;
  const parts = name.replace(/\s+(Pvt\.?\s*Ltd\.?|Limited|LLP|Inc\.?)$/i, "").trim();
  if (parts.length <= maxLen) return parts;
  return `${parts.slice(0, maxLen - 1).trim()}…`;
}

export function getBrandedProductTitle(companyName: string): string {
  const short = getCompanyShortName(companyName, 40);
  return `${short} — ${PLATFORM_NAME}`;
}
