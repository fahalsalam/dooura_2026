import { useNavigate } from "react-router-dom";

import { EmployeesAccess } from "./EmployeesAccess";
import EmployeesPage from "@/renderer/features/employee/pages/employee-management";

export function EmployeesModule() {
  const navigate = useNavigate();

  return (
    <EmployeesAccess>
      <EmployeesPage
        onViewReport={(id, name, deviceName) => {
          navigate(`/app/employees/${id}/report`, {
            state: { reportUser: { id, name, deviceName } },
          });
        }}
        onEmployeeClick={(employee) => {
          navigate(`/app/employees/${employee.id}`);
        }}
      />
    </EmployeesAccess>
  );
}
