import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Message, Page, PageHeader, Panel } from "@/components/page/Page";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { CATEGORY_ORDER, REPORTS, type ReportDef } from "@/constants/reportsCatalog";
import { cn } from "@/lib/utils";
import { canViewReport } from "@/store/auth-permissions";
import { selectAuthUser } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";

const FAV_KEY = "dooura:report-favorites";

function loadFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** All reports the user may open, by subject, with their favorites on top. */
export default function ReportsPage() {
  const user = useAppSelector(selectAuthUser);
  const [params, setFilters] = useUrlFilters();
  const [favorites, setFavorites] = useState(loadFavorites);
  const search = params.get("q") ?? "";

  const available = useMemo(() => REPORTS.filter((report) => canViewReport(user, report.id, user?.roleContext ?? null)), [user]);
  const q = search.trim().toLowerCase();
  const matching = available.filter((report) => !q || `${report.title} ${report.description} ${report.category}`.toLowerCase().includes(q));
  const sections = [
    { title: "Favorites", reports: matching.filter((report) => favorites.includes(report.id)) },
    ...CATEGORY_ORDER.map((title) => ({ title, reports: matching.filter((report) => report.category === title) })),
  ].filter((section) => section.reports.length > 0);

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
    } catch {
      /* storage is full or blocked: the choice lasts until the page closes */
    }
  };

  return (
    <Page>
      <PageHeader title="Reports" description="Time, attendance, cost and progress across the company" />
      {available.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <Message title="You don't have access to any reports" description="Ask a company admin to change your role." />
        </div>
      ) : (
        <>
          <Input
            type="search"
            aria-label="Find a report"
            placeholder="Find a report"
            value={search}
            onChange={(event) => setFilters({ q: event.target.value })}
            className="w-full shadow-none sm:w-64"
          />
          {sections.length === 0 ? (
            <div className="rounded-lg border bg-card">
              <Message title="No reports match your search" action={{ label: "Clear search", onClick: () => setFilters({ q: null }) }} />
            </div>
          ) : (
            <div className="gap-4 lg:columns-2 2xl:columns-3">
              {sections.map((section) => (
                <Panel key={section.title} title={section.title} className="mb-4 break-inside-avoid">
                  <ul className="pb-2">
                    {section.reports.map((report) => (
                      <ReportRow key={report.id} report={report} favorite={favorites.includes(report.id)} onToggle={() => toggleFavorite(report.id)} />
                    ))}
                  </ul>
                </Panel>
              ))}
            </div>
          )}
        </>
      )}
    </Page>
  );
}

function ReportRow({ report, favorite, onToggle }: { report: ReportDef; favorite: boolean; onToggle: () => void }) {
  return (
    <li className="relative flex items-center gap-2 py-2 pl-[18px] pr-3 hover:bg-muted/50">
      <div className="min-w-0 flex-1 text-sm">
        {/* The link covers the row; the star sits above it. */}
        <Link to={report.route} className="font-medium after:absolute after:inset-0 hover:text-brand-ink focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring">
          {report.title}
        </Link>
        <p className="text-muted-foreground">{report.description}</p>
      </div>
      <button
        type="button"
        aria-pressed={favorite}
        aria-label={`${report.title} is a favorite`}
        title={favorite ? "Remove from favorites" : "Add to favorites"}
        onClick={onToggle}
        className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Star className={cn("h-4 w-4", favorite && "fill-brand text-brand")} />
      </button>
    </li>
  );
}
