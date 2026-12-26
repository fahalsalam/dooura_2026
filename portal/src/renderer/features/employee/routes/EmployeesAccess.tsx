import type { ReactNode } from "react";
import { Message, Page, PageHeader } from "@/components/page/Page";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import { canAuthViewModule } from "@/store/auth-permissions";

/** Same rule as the menu: admins, and roles granted the Employees module. */
export function EmployeesAccess({ children }: { children: ReactNode }) {
  const user = useAppSelector(selectAuthUser);
  if (canAuthViewModule(user, "employees")) return <>{children}</>;
  return (
    <Page>
      <PageHeader title="Employees" />
      <div className="rounded-lg border bg-card">
        <Message title="You don't have access to employees" description="Ask a company admin to change your role." />
      </div>
    </Page>
  );
}
