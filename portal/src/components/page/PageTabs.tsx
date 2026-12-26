import { useEffect, useRef, type ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface PageTab<K extends string> {
  key: K;
  label: string;
  count?: number;
}

/** Underlined tabs with counts. Pass TabsContent as children when the tabs switch panels. */
export function PageTabs<K extends string>({
  value,
  onChange,
  tabs,
  children,
}: {
  value: K;
  onChange: (key: K) => void;
  tabs: PageTab<K>[];
  children?: ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  // On a phone the tabs scroll sideways; keep the selected one in view.
  useEffect(() => {
    const row = list.current;
    const active = row?.querySelector<HTMLElement>('[data-state="active"]');
    if (!row || !active) return;
    const left = active.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    if (left < row.scrollLeft || left + active.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = left - 24;
  }, [value]);

  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as K)}>
      <TabsList ref={list} className="h-auto w-full justify-start gap-5 overflow-x-auto rounded-none border-b bg-transparent p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.key}
            value={tab.key}
            className="group h-10 rounded-none border-b-2 border-transparent px-0.5 font-normal text-muted-foreground data-[state=active]:border-brand data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:shadow-none"
          >
            {tab.label}
            {tab.count !== undefined && <span className="ml-1.5 font-normal text-muted-foreground">{tab.count}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
