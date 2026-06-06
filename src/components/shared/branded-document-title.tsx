"use client";

import { useEffect } from "react";
import { useCompanyBranding } from "@/hooks/useCompanyBranding";

export function BrandedDocumentTitle() {
  const { pageTitle } = useCompanyBranding();

  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  return null;
}
