import { useMemo } from "react";

import { useRunningTasks } from "@/hooks/useRunningTasks";



/**

 * Sidebar badge for Running Tasks.

 * Uses `/getRunningTask` (via `useRunningTasks`) merged with TimerContext so

 * employees see the correct count on login without waiting for timer hydrate.

 */

export function useRunningTaskCount(projectId?: number | null) {

  const { data: tasks = [], isLoading, isFetching, isError, error } =

    useRunningTasks(projectId);



  const data = useMemo(

    () => tasks.filter((t) => t.running).length,

    [tasks]

  );



  return {

    data,

    isLoading,

    isFetching,

    isError,

    error,

  };

}

