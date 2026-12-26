import { History as HistoryIcon } from "lucide-react";
import { TimeHistoryTable } from "@/components/TimeHistoryTable";
import { PageHeader } from "@/components/PageHeader";

interface HistoryProps {
  onLogout: () => void;
}

export default function History(_props: HistoryProps) {
  return (
    <div className="min-h-full bg-white">
      <PageHeader
        leading={<HistoryIcon className="h-4 w-4" />}
        title="Time History"
        description="Track and analyze your work patterns"
      />
      <div className="px-6 pb-6">
        <TimeHistoryTable />
      </div>
    </div>
  );
}
