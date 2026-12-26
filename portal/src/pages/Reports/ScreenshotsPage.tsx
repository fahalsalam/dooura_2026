import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "react-query";
import { Link, useSearchParams } from "react-router-dom";
import { addDays, format, formatDistanceToNowStrict, isToday, isYesterday } from "date-fns";
import { Camera, ChevronLeft, ChevronRight, Clock, ImageOff, ListChecks, MonitorSmartphone, Search, Timer, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { cn } from "@/lib/utils";
import { IconChip, PersonAvatar } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import { GALLERY_PAGE, getScreenshotPeople, getScreenshots, type GalleryShot, type LocalRange } from "@/services/employeeActivity";
import { useScreenshotSrc } from "./AgentScreenshotImage";
import { Stat, share } from "./EmployeeActivityPage";

const PERIODS = [
  { value: "today", label: "Today", days: 1 },
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
];
const EVERYONE = "all";
const EMPLOYEE_PATH = "/app/reports/employee-activity";
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
const dayTitle = (date: Date) => (isToday(date) ? "Today" : isYesterday(date) ? "Yesterday" : format(date, "EEEE, d MMMM"));
const timeOf = (shot: GalleryShot) => (shot.takenAt ? format(shot.takenAt, "h:mm aaa") : "Unknown time");

export default function ScreenshotsPage() {
  const [search, setSearch] = useSearchParams();
  const period = PERIODS.find((entry) => entry.value === search.get("period")) ?? PERIODS[0];
  const person = search.get("person") || EVERYONE;
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    setSearch(next, { replace: true });
  };

  // The list is asked for only once typing has paused.
  const [text, setText] = useState("");
  const [needle, setNeedle] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setNeedle(text.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [text]);

  const today = dayKey(new Date());
  const range: LocalRange = useMemo(
    () => ({ from: dayKey(addDays(new Date(`${today}T00:00:00`), -(period.days - 1))), to: today }),
    [period.days, today]
  );
  const people = useQuery(["agent-screenshot-people", range.from, range.to], () => getScreenshotPeople(range), { keepPreviousData: true, staleTime: 60 * 1000 });
  const shots = useInfiniteQuery(
    ["agent-screenshots", range.from, range.to, person, needle],
    ({ pageParam = 1 }) => getScreenshots(range, { person: person === EVERYONE ? undefined : person, search: needle || undefined }, pageParam as number),
    { getNextPageParam: (last, pages) => (last.length === GALLERY_PAGE ? pages.length + 1 : undefined), staleTime: 60 * 1000 }
  );
  const loaded = useMemo(() => shots.data?.pages.flat() ?? [], [shots.data]);
  const days = useMemo(() => {
    const groups: { key: string; title: string; shots: { shot: GalleryShot; index: number }[] }[] = [];
    loaded.forEach((shot, index) => {
      const key = shot.takenAt ? dayKey(shot.takenAt) : "unknown";
      if (groups[groups.length - 1]?.key !== key) groups.push({ key, title: shot.takenAt ? dayTitle(shot.takenAt) : "Unknown day", shots: [] });
      groups[groups.length - 1].shots.push({ shot, index });
    });
    return groups;
  }, [loaded]);

  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => setOpen(null), [range.from, range.to, person, needle]);

  const list = people.data ?? [];
  const chosen = list.find((entry) => entry.key === person);
  const scope = person === EVERYONE ? list : chosen ? [chosen] : [];
  const total = scope.reduce((sum, entry) => sum + entry.screenshots, 0);
  const onTask = scope.reduce((sum, entry) => sum + entry.taskScreenshots, 0);
  const latest = scope.reduce<Date | null>((max, entry) => (entry.lastAt && (!max || entry.lastAt > max) ? entry.lastAt : max), null);

  return (
    <Page className="max-w-none">
      <PageHeader
        title="Screenshots"
        description="What the desktop agent captured on your team's screens, newest first."
        actions={
          <Select value={period.value} onValueChange={(value) => set({ period: value })}>
            <SelectTrigger className="h-9 w-40 shadow-none" aria-label="Period"><SelectValue /></SelectTrigger>
            <SelectContent>{PERIODS.map((entry) => <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>)}</SelectContent>
          </Select>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={Camera} tone="violet" label="Screenshots" value={people.data ? total : "–"} note={chosen ? chosen.name : undefined} />
        <Stat icon={Users} tone="indigo" label="People captured" value={people.data ? list.length : "–"} note={people.data && list.some((entry) => !entry.linked) ? `${list.filter((entry) => !entry.linked).length} not linked to an employee` : undefined} />
        <Stat icon={Timer} tone="emerald" label="Taken on a task" value={people.data ? `${share(onTask, total)}%` : "–"} note={people.data ? `${onTask} of ${total}` : undefined} />
        <Stat icon={Clock} tone="sky" label="Latest" value={<span className="text-base">{latest ? `${formatDistanceToNowStrict(latest)} ago` : "–"}</span>} note={latest ? format(latest, "d MMM, h:mm aaa") : undefined} />
      </div>

      <Panel
        title="Gallery"
        icon={<IconChip icon={Camera} tone="violet" />}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={chosen || person === EVERYONE ? person : EVERYONE} onValueChange={(value) => set({ person: value })}>
              <SelectTrigger className="h-9 w-56 shadow-none" aria-label="Person"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={EVERYONE}>Everyone</SelectItem>
                {list.map((entry) => (
                  <SelectItem key={entry.key} value={entry.key}>
                    {entry.name} <span className="text-muted-foreground">({entry.screenshots})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={text} onChange={(event) => setText(event.target.value)} placeholder="Window title or task" aria-label="Search window titles and tasks" className="h-9 w-56 pl-8 shadow-none" />
            </div>
          </div>
        }
      >
        <div className="px-[18px] pb-5">
          {shots.error ? (
            <Message title="Screenshots could not be loaded" description={errorText(shots.error)} action={{ label: "Try again", onClick: () => void shots.refetch() }} />
          ) : shots.isLoading ? (
            <div className={grid}>{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-video w-full" />)}</div>
          ) : loaded.length === 0 ? (
            <Message
              title={needle ? "No screenshots match the search" : "No screenshots in this period"}
              description={needle ? "Try other words, another person or a longer period." : "The agent takes them while someone is working. Try a longer period."}
            />
          ) : (
            <>
              {days.map((day) => (
                <section key={day.key} aria-label={day.title} className="mt-4 first:mt-1">
                  <h3 className="mb-2.5 text-sm font-semibold">{day.title}</h3>
                  <ul className={grid}>
                    {day.shots.map(({ shot, index }) => (
                      <li key={shot.id} className="min-w-0">
                        <Tile shot={shot} showPerson={person === EVERYONE} onOpen={() => setOpen(index)} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {shots.hasNextPage && (
                  <Button variant="outline" size="sm" className="text-sm" disabled={shots.isFetchingNextPage} onClick={() => void shots.fetchNextPage()}>
                    {shots.isFetchingNextPage ? "Loading…" : "Show more"}
                  </Button>
                )}
                <span className="text-sm text-muted-foreground">
                  {needle ? `${loaded.length}${shots.hasNextPage ? "+" : ""} matching` : `Showing ${loaded.length} of ${Math.max(total, loaded.length)}`}
                </span>
              </div>
            </>
          )}
        </div>
      </Panel>

      {open != null && loaded[open] && (
        <Viewer
          shot={loaded[open]}
          position={`${open + 1} of ${loaded.length}${shots.hasNextPage ? "+" : ""}`}
          onPrevious={open > 0 ? () => setOpen(open - 1) : undefined}
          onNext={
            open < loaded.length - 1
              ? () => setOpen(open + 1)
              : shots.hasNextPage && !shots.isFetchingNextPage
                ? () => void shots.fetchNextPage().then(() => setOpen(open + 1))
                : undefined
          }
          onClose={() => setOpen(null)}
        />
      )}
    </Page>
  );
}

const grid = "grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6";

/** The image is downloaded only once the tile comes near the screen. */
function Tile({ shot, showPerson, onOpen }: { shot: GalleryShot; showPerson: boolean; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || near) return;
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && setNear(true), { rootMargin: "300px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);
  const { src, failed } = useScreenshotSrc(shot.id, near && shot.hasImage);
  const label = `${shot.personName}, ${timeOf(shot)}${shot.caption ? `, ${shot.caption}` : ""}`;

  return (
    <button ref={ref} type="button" onClick={onOpen} aria-label={`Open screenshot: ${label}`} className="group block w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
      <span className="relative block aspect-video overflow-hidden rounded-md border bg-muted">
        {src ? (
          <img src={src} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none" />
        ) : (
          <span className="flex h-full w-full items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            {!shot.hasImage ? "Not uploaded yet" : failed ? <><ImageOff className="h-3.5 w-3.5" aria-hidden />Could not load</> : null}
          </span>
        )}
        <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">{timeOf(shot)}</span>
      </span>
      {showPerson && (
        <span className="mt-1.5 flex items-center gap-1.5">
          <PersonAvatar name={shot.personName} className="h-5 w-5 text-[9px]" />
          <span className="truncate text-xs font-medium">{shot.personName}</span>
        </span>
      )}
      <span className={cn("block truncate text-xs text-muted-foreground", !showPerson && "mt-1.5")} title={shot.caption}>{shot.caption || "No window title"}</span>
    </button>
  );
}

/* ---------- Full-size viewer ---------- */

function Viewer({ shot, position, onPrevious, onNext, onClose }: {
  shot: GalleryShot;
  position: string;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const { src, failed, retry } = useScreenshotSrc(shot.id, shot.hasImage);
  const day = shot.takenAt ? dayKey(shot.takenAt) : null;
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="flex max-h-[94vh] w-[96vw] max-w-[1500px] flex-col gap-0 overflow-hidden p-0 lg:flex-row"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" && onPrevious) onPrevious();
          if (event.key === "ArrowRight" && onNext) onNext();
        }}
      >
        <div className="relative flex min-h-[240px] min-w-0 flex-1 items-center justify-center bg-neutral-950">
          {src ? (
            <img src={src} alt={shot.caption || "Screenshot"} className="max-h-[60vh] w-full object-contain lg:max-h-[94vh]" />
          ) : (
            <p className="flex flex-col items-center gap-3 p-8 text-sm text-neutral-300">
              {!shot.hasImage ? "The agent has not uploaded this image yet." : failed ? "The image could not be loaded." : "Loading…"}
              {failed && <Button variant="secondary" size="sm" onClick={retry}>Try again</Button>}
            </p>
          )}
          <Button variant="secondary" size="icon" className="absolute left-3 top-1/2 h-9 w-9 -translate-y-1/2 rounded-full opacity-90" disabled={!onPrevious} onClick={onPrevious} aria-label="Newer screenshot"><ChevronLeft className="h-5 w-5" /></Button>
          <Button variant="secondary" size="icon" className="absolute right-3 top-1/2 h-9 w-9 -translate-y-1/2 rounded-full opacity-90" disabled={!onNext} onClick={onNext} aria-label="Older screenshot"><ChevronRight className="h-5 w-5" /></Button>
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t p-5 lg:w-80 lg:border-l lg:border-t-0">
          <div className="pr-8">
            <DialogTitle className="break-words text-base leading-snug">{shot.caption || "No window title"}</DialogTitle>
            <DialogDescription className="mt-1 tabular-nums">{shot.takenAt ? format(shot.takenAt, "EEEE, d MMMM yyyy, h:mm:ss aaa") : "Unknown time"}</DialogDescription>
          </div>
          <dl className="grid gap-3.5 text-sm">
            <Fact icon={<PersonAvatar name={shot.personName} className="h-8 w-8" />} label="Person">{shot.personName}</Fact>
            <Fact icon={<IconChip icon={ListChecks} tone={shot.task ? "emerald" : "slate"} className="h-8 w-8" />} label="Task">
              {shot.task ?? <span className="text-muted-foreground">No task timer was running</span>}
            </Fact>
            <Fact icon={<IconChip icon={MonitorSmartphone} tone="cyan" className="h-8 w-8" />} label="Device">{shot.device ?? "Unknown"}</Fact>
          </dl>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
            <Badge variant="outline" className="font-normal tabular-nums shadow-none">{position}</Badge>
            <Button asChild variant="outline" size="sm" className="text-sm">
              <Link to={`${EMPLOYEE_PATH}?person=${encodeURIComponent(shot.personKey)}&period=day${day ? `&day=${day}` : ""}`}>See this person's day</Link>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Use the left and right arrow keys to move between screenshots.</p>
        </aside>
      </DialogContent>
    </Dialog>
  );
}

const Fact = ({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) => (
  <div className="flex items-center gap-3">
    {icon}
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium">{children}</dd>
    </div>
  </div>
);
