import { PropsWithChildren } from "react";
import { Navigate } from "react-router-dom";
import { useAppSelector } from "@/store/hooks";
import { selectHasSession } from "@/store/authSlice";

interface ProtectedRouteProps {
  redirectTo?: string;
  isAuthenticated?: boolean;
}

export function ProtectedRoute({
  children,
  redirectTo = "/login",
  isAuthenticated,
}: PropsWithChildren<ProtectedRouteProps>) {
  const hasSession = useAppSelector(selectHasSession);
  const allowAccess =
    typeof isAuthenticated === "boolean" ? isAuthenticated : hasSession;

  if (!allowAccess) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
}
