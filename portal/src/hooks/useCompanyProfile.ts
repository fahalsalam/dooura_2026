import { useMutation, useQuery, useQueryClient } from "react-query";
import { getCompanyProfile, updateCompanyProfile } from "@/services/companyService";
import type { CompanyProfile, CompanyProfilePatch } from "@/types/company";

/**
 * The shared, cross-product company profile. Cached under a stable key so other
 * parts of Dooura can read the tenant's country/currency without re-fetching.
 */
export function useCompanyProfile() {
  return useQuery<CompanyProfile>(["company-profile"], getCompanyProfile);
}

export function useUpdateCompanyProfile() {
  const queryClient = useQueryClient();
  return useMutation(
    (patch: CompanyProfilePatch) => {
      const previous = queryClient.getQueryData<CompanyProfile>(["company-profile"]) ?? null;
      return updateCompanyProfile(patch, previous);
    },
    {
      onSuccess: async (updated) => {
        queryClient.setQueryData(["company-profile"], updated);
        // Confirm against GET when it still has a profile. A blank GET must
        // not replace the values that were just saved.
        try {
          const fresh = await getCompanyProfile();
          if (fresh.companyName.trim()) {
            queryClient.setQueryData(["company-profile"], fresh);
          }
        } catch {
          /* keep the profile built from the save */
        }
      },
    }
  );
}
