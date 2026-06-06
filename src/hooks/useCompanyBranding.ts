"use client";

import { useContext, useMemo } from "react";
import { DataRefreshContext } from "@/contexts/data-refresh-context";
import { getCompanySettings } from "@/lib/repositories";
import {
  DEFAULT_COMPANY,
  getBrandedProductTitle,
  getCompanyShortName,
  PLATFORM_NAME,
  PLATFORM_TAGLINE,
} from "@/lib/branding";

function readBranding() {
  let company = DEFAULT_COMPANY;
  if (typeof window !== "undefined") {
    try {
      const settings = getCompanySettings();
      company = {
        name: settings.name || DEFAULT_COMPANY.name,
        tagline: settings.tagline || DEFAULT_COMPANY.tagline,
        email: settings.email || DEFAULT_COMPANY.email,
        logoBase64: settings.logoBase64,
      };
    } catch {
      /* before initializeData */
    }
  }

  return {
    ...company,
    shortName: getCompanyShortName(company.name),
    platformName: PLATFORM_NAME,
    platformTagline: PLATFORM_TAGLINE,
    pageTitle: getBrandedProductTitle(company.name),
  };
}

export function useCompanyBranding() {
  const refresh = useContext(DataRefreshContext);
  void refresh?.tick;

  return useMemo(() => readBranding(), [refresh?.tick]);
}
