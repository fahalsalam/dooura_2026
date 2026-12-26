/**
 * One tile in the cross-product app switcher (Zoho/Google-waffle style). Sourced
 * from the shared Platform BFF (GET /bff/auth/apps), which filters the central
 * VRILIX catalog by the products THIS user is actually assigned (from the session
 * cookie's `products` claim) and marks the current app. `current` = Dooura here.
 *
 * Why the BFF and not Dooura's own /auth/apps: under the BFF token-exchange the
 * native Dooura token carries no products claim, so only the BFF (which holds the
 * central identity) can filter correctly.
 */
export interface SwitchableApp {
  key: string;
  name: string;
  short: string;
  color: string;
  url: string;
  current: boolean;
}

interface AppsEnvelope {
  success: boolean;
  data: SwitchableApp[] | null;
}

/** The VRILIX family apps this user can jump to. Non-critical — returns [] on failure. */
export async function getSwitchableApps(): Promise<SwitchableApp[]> {
  try {
    // Same-origin relative path → the portal forwards /bff to the shared BFF and
    // the session cookie rides automatically.
    const res = await fetch("/bff/auth/apps", {
      method: "GET",
      credentials: "include",
      headers: { accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as AppsEnvelope;
    return data?.success && Array.isArray(data.data) ? data.data : [];
  } catch {
    return [];
  }
}
