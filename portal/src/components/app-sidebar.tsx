import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { useLocation } from "react-router-dom";
import { PanelLeft } from "lucide-react";
import { DoouraLogo } from "@/components/DoouraLogo";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { isAppNavItemActive, normalizeAppPage, useAppNavItems } from "@/hooks/useAppNavItems";

interface AppSidebarProps {
  currentPage: string;
  onPageChange: (page: string) => void;
  userRole?: string;
}

const activeClass =
  "data-[active=true]:bg-selected data-[active=true]:font-semibold data-[active=true]:text-brand-ink data-[active=true]:hover:bg-selected data-[active=true]:hover:text-brand-ink";

/** Collapsed menu entry: the icon with its name in small text underneath. */
const RailButton = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<"button"> & { active?: boolean }>(
  ({ active, className, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      data-active={active ? "true" : undefined}
      className={cn(
        "flex w-full flex-col items-center gap-1 rounded-md px-0.5 py-1.5 text-center text-[10px] font-medium leading-tight text-muted-foreground outline-none ring-sidebar-ring transition-colors",
        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2",
        "data-[active=true]:bg-selected data-[active=true]:font-semibold data-[active=true]:text-brand-ink [&>svg]:size-[18px] [&>svg]:shrink-0",
        className
      )}
      {...props}
    />
  )
);
RailButton.displayName = "RailButton";

/** Main menu. On phones the bottom bar takes over, so this renders from md up. */
export function AppSidebar({ currentPage, onPageChange, userRole = "Employee" }: AppSidebarProps) {
  const location = useLocation();
  const { isMobile, open, toggleSidebar } = useSidebar();
  const { sections } = useAppNavItems(userRole);
  const currentView = new URLSearchParams(location.search).get("view") ?? "employee";
  const activePage = normalizeAppPage(currentPage);

  if (isMobile) return null;

  return (
    <Sidebar collapsible="icon" aria-label="Main">
      <SidebarHeader className="h-14 shrink-0 flex-row items-center gap-2.5 px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
        <DoouraLogo className="h-7 w-7 shrink-0" />
        <span className="truncate text-base font-semibold group-data-[collapsible=icon]:hidden">Dooura</span>
      </SidebarHeader>

      <SidebarContent className="gap-1">
        {sections.map((section) => (
          <SidebarGroup key={section.label} className="py-1.5">
            <SidebarGroupLabel className="h-7 font-normal text-muted-foreground">{section.label}</SidebarGroupLabel>
            <SidebarMenu className="gap-0.5">
              {section.items.map((item) => {
                const active = isAppNavItemActive(item, activePage, location.pathname, currentView);
                // One child is just the item itself.
                const children = active && (item.children?.length ?? 0) > 1 ? item.children! : [];
                // Collapsed: icon with its name underneath. Sub-items have nowhere to show, so they open as a menu beside the icon.
                if (!open) {
                  const label = (
                    <>
                      <item.icon className={item.iconClass} aria-hidden />
                      <span className="w-full break-words">{item.title}</span>
                    </>
                  );
                  if ((item.children?.length ?? 0) <= 1) {
                    return (
                      <SidebarMenuItem key={item.href}>
                        <RailButton active={active} aria-current={active ? "page" : undefined} onClick={() => onPageChange(item.href)}>
                          {label}
                        </RailButton>
                      </SidebarMenuItem>
                    );
                  }
                  return (
                    <SidebarMenuItem key={item.href}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <RailButton active={active}>{label}</RailButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right" align="start" sideOffset={8} className="min-w-48">
                          <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {item.children!.map((child) => {
                            const childActive = active && isAppNavItemActive(child, activePage, location.pathname, currentView);
                            return (
                              <DropdownMenuItem
                                key={child.href}
                                aria-current={childActive ? "page" : undefined}
                                className={cn("gap-2", childActive && "font-semibold text-brand-ink")}
                                onSelect={() => onPageChange(child.href)}
                              >
                                <child.icon className={cn("size-4", child.iconClass)} aria-hidden />
                                {child.title}
                              </DropdownMenuItem>
                            );
                          })}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </SidebarMenuItem>
                  );
                }
                return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        aria-current={active && children.length === 0 ? "page" : undefined}
                        tooltip={item.title}
                        className={activeClass}
                        onClick={() => onPageChange(item.href)}
                      >
                        <item.icon className={item.iconClass} />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                      {item.badge ? <SidebarMenuBadge>{item.badge > 99 ? "99+" : item.badge}</SidebarMenuBadge> : null}
                      {children.length > 0 && (
                        <SidebarMenuSub className="mt-0.5 gap-0.5">
                          {children.map((child) => {
                            const childActive = isAppNavItemActive(child, activePage, location.pathname, currentView);
                            return (
                              <SidebarMenuSubItem key={child.href}>
                                <SidebarMenuSubButton asChild isActive={childActive} className="data-[active=true]:bg-transparent data-[active=true]:font-semibold data-[active=true]:text-brand-ink">
                                  <button
                                    type="button"
                                    className="w-full"
                                    aria-current={childActive ? "page" : undefined}
                                    onClick={() => onPageChange(child.href)}
                                  >
                                    {/* Wrapped so the sub-button's own "direct svg" colour rule does not override the item colour. */}
                                    <span className="flex shrink-0" aria-hidden>
                                      <child.icon className={cn("size-4", child.iconClass)} />
                                    </span>
                                    <span>{child.title}</span>
                                  </button>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          })}
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            {open ? (
              <SidebarMenuButton className="text-muted-foreground" aria-expanded onClick={toggleSidebar}>
                <PanelLeft />
                <span>Collapse menu</span>
              </SidebarMenuButton>
            ) : (
              <RailButton aria-expanded={false} onClick={toggleSidebar}>
                <PanelLeft aria-hidden />
                <span>Expand</span>
              </RailButton>
            )}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
