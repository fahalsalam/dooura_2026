import { useEffect, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "react-query";

import { getCompanyProfile } from "@/services/companyService";
import { setCurrency } from "@/lib/currency";
import { useAppSelector } from "@/store/hooks";
import { selectHasSession } from "@/store/authSlice";

/**
 * Feeds the tenant's configured currency into `lib/currency` so every money
 * value in the app renders with it.
 *
 * Source: Onboarding company profile (`GET /api/v1/onboarding/company-profile`),
 * the same record the Company Profile settings page edits.
 *
 * Only fetches once authenticated. Shared query key with the settings page.
 */
export function CurrencyProvider({ children }: { children: ReactNode }) {
  const isAuthenticated = useAppSelector(selectHasSession);

  const { data } = useQuery(["company-profile"], getCompanyProfile, {
    enabled: isAuthenticated,
    retry: false,
    staleTime: 30 * 60 * 1000,
  });

  // Checking out signs the person out without reloading the page. Forget the
  // company then, so the next person never sees another company's currency.
  const queryClient = useQueryClient();
  const wasAuthenticated = useRef(isAuthenticated);
  useEffect(() => {
    if (wasAuthenticated.current && !isAuthenticated) {
      queryClient.removeQueries(["company-profile"]);
      setCurrency(null);
    }
    wasAuthenticated.current = isAuthenticated;
  }, [isAuthenticated, queryClient]);

  useEffect(() => {
    if (!isAuthenticated || !data) return;
    const currency =
      data.currency ?? data.regionalSettings?.baseCurrency ?? undefined;
    setCurrency(currency, data.decimalPlaces);
  }, [isAuthenticated, data]);

  return <>{children}</>;
}
