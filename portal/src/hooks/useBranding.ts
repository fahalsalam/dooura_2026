import { useMutation, useQuery, useQueryClient } from "react-query";
import {
  getBranding,
  updateBranding,
  type BrandingDto,
  type UpdateBrandingRequest,
} from "@/services/brandingService";
import {
  completeOnboarding,
  skipOnboardingBranding,
  updateOnboardingCompanyProfile,
  type UpdateOnboardingCompanyProfileRequest,
} from "@/services/onboardingService";

export function useBranding() {
  return useQuery(["branding"], getBranding, {
    select: (response): BrandingDto | null =>
      response.success ? response.data : null,
  });
}

export function useUpdateBranding() {
  const queryClient = useQueryClient();
  return useMutation(
    (body: UpdateBrandingRequest) => updateBranding(body),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["branding"]);
      },
    }
  );
}

export function useUpdateOnboardingCompanyProfile() {
  const queryClient = useQueryClient();
  return useMutation(
    (body: UpdateOnboardingCompanyProfileRequest) =>
      updateOnboardingCompanyProfile(body),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["branding"]);
        queryClient.invalidateQueries(["company-profile"]);
      },
    }
  );
}

export function useSkipOnboardingBranding() {
  const queryClient = useQueryClient();
  return useMutation(skipOnboardingBranding, {
    onSuccess: () => {
      queryClient.invalidateQueries(["branding"]);
    },
  });
}

export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  return useMutation(completeOnboarding, {
    onSuccess: () => {
      queryClient.invalidateQueries(["branding"]);
    },
  });
}
