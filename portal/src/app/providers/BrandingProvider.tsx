import { useEffect, type ReactNode } from "react";
import { useQuery } from "react-query";

import { getBranding } from "@/services/brandingService";
import {
  applyAccentColor,
  normalizeHex,
  saveAccentColor,
} from "@/lib/accent";
import { useAppSelector } from "@/store/hooks";
import { selectHasSession } from "@/store/authSlice";

const DEFAULT_ACCENT = "#4F46E5";

/**
 * After login, load onboarding/branding and push the tenant accent into CSS
 * variables (`--primary`, etc.) so tabs, nav, and CTAs using `bg-primary`
 * recolor everywhere — not only on the Branding settings page.
 */
export function BrandingProvider({ children }: { children: ReactNode }) {
  const isAuthenticated = useAppSelector(selectHasSession);

  const { data } = useQuery(["branding"], getBranding, {
    enabled: isAuthenticated,
    retry: false,
    staleTime: 30 * 60 * 1000,
    select: (response) => (response.success ? response.data : null),
  });

  useEffect(() => {
    if (!data) return;
    const hex =
      normalizeHex(data.primaryColor) ??
      normalizeHex(data.accentColor) ??
      DEFAULT_ACCENT;
    applyAccentColor(hex);
    saveAccentColor(hex);
  }, [data]);

  return <>{children}</>;
}
