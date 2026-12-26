import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { BarChart3 } from "lucide-react";

const DUMMY_DATA_ROWS = [
  { label: "Active projects", value: "12", change: "+2" },
  { label: "Pending approvals", value: "5", change: "-1" },
  { label: "Open tickets", value: "28", change: "+4" },
  { label: "Scheduled meetings", value: "8", change: "0" },
];

interface CustomDataSectionProps {
  title?: string;
}

export function CustomDataSection({ title = "Data Section" }: CustomDataSectionProps) {
  return (
    <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          {title}
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Custom data overview (dummy)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {DUMMY_DATA_ROWS.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
            >
              <span className="text-sm text-muted-foreground">{row.label}</span>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{row.value}</span>
                {row.change !== "0" && (
                  <span className={row.change.startsWith("+") ? "text-xs text-green-600" : "text-xs text-red-600"}>
                    {row.change}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default CustomDataSection;
