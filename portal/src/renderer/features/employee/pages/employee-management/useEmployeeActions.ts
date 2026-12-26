import { useMutation, useQueryClient } from "react-query";
import { toast } from "sonner";
import { useUpdateEmployeeMutation } from "@/renderer/features/employee/api/hooks";
import { employeeFeatureQueryKeys } from "@/renderer/features/employee/api/queryKeys";
import { setEmployeeActive } from "./service";
import type { Employee } from "./types";
import { buildErrorMessage } from "./utils";

/** Edit and deactivate, shared by the employee list and the profile. Each resolves to true when saved. */
export function useEmployeeActions() {
  const queryClient = useQueryClient();
  const update = useUpdateEmployeeMutation();
  const activation = useMutation(({ id, active }: { id: number; active: boolean }) => setEmployeeActive(id, active));

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries(employeeFeatureQueryKeys.employees()),
      queryClient.invalidateQueries(employeeFeatureQueryKeys.teams()),
    ]);

  const save = async (id: number, employee: Omit<Employee, "id">, portalUserEmail: string, portalPassword: string) => {
    try {
      const result = await update.mutateAsync({ userId: id, employee, portalUserEmail, portalPassword });
      // The record saved, but say so when the central login did not.
      if (result?.vrilixLogin === false) {
        toast.warning("Employee updated in Dooura only", {
          description: result.vrilixMessage ?? "The central login could not be updated for this employee.",
          duration: 12000,
        });
      } else {
        toast.success("Changes saved");
      }
      await refresh();
      return true;
    } catch (error) {
      toast.error(buildErrorMessage(error));
      return false;
    }
  };

  const setActive = async (employee: Employee, active: boolean) => {
    try {
      await activation.mutateAsync({ id: employee.id, active });
      toast.success(active ? `${employee.name} reactivated` : `${employee.name} deactivated`);
      await refresh();
      return true;
    } catch (error) {
      toast.error(buildErrorMessage(error));
      return false;
    }
  };

  return { save, setActive, changingActive: activation.isLoading };
}
