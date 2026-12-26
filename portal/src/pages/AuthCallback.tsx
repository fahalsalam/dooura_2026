import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppDispatch } from "@/store/hooks";
import { ssoExchangeThunk } from "@/store/authSlice";
import { readSsoCallback } from "@/services/oidc";
import AuthSplash from "@/components/AuthSplash";

/**
 * OAuth callback landing (legacy SSO). Prefer email/password login.
 * If a code is present we still try to exchange it; otherwise bounce to /login.
 */
export default function AuthCallback() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const ran = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    (async () => {
      try {
        const { code, codeVerifier, redirectUri } = readSsoCallback(window.location.search);
        await dispatch(ssoExchangeThunk({ code, codeVerifier, redirectUri })).unwrap();
        navigate("/app", { replace: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Sign-in failed.";
        setError(msg);
        setTimeout(
          () => navigate(`/login?sso_error=${encodeURIComponent(msg)}`, { replace: true }),
          1800,
        );
      }
    })();
  }, [dispatch, navigate]);

  return error ? (
    <AuthSplash
      heading="Can't sign in"
      sub={error}
      hint="Taking you back to the login page…"
      showDots={false}
    />
  ) : (
    <AuthSplash
      heading="Signing you in…"
      sub="Setting up your session and opening your workspace."
    />
  );
}
