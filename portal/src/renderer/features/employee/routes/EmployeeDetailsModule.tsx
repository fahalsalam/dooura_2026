import { EmployeesAccess } from "./EmployeesAccess";
import EmployeeDetailsPage from "@/renderer/features/employee/pages/employee-management/EmployeeDetails";

export function EmployeeDetailsModule() {
  return (
    <EmployeesAccess>
      <EmployeeDetailsPage />
    </EmployeesAccess>
  );
}
