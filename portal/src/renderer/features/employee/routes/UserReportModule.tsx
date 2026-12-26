import { useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import UserReportPage from "@/renderer/features/employee/pages/user-report";

export function UserReportModule() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const reportUser = (location.state as { reportUser?: { id: number; name: string; deviceName?: string } } | undefined)
    ?.reportUser;

  useEffect(() => {
    if (!userId) {
      navigate("/app/employees", { replace: true });
    }
  }, [userId, navigate]);

  if (!userId) {
    return null;
  }
  return (
    <UserReportPage
      userId={Number(userId)}
      userName={reportUser?.name || "Employee"}
      deviceName={reportUser?.deviceName}
      onBack={() => navigate("/app/employees")}
    />
  );
}

