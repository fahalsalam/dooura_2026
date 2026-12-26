import { NotificationsBell } from "@/components/NotificationsBell";
import { QuickCreateMenu } from "@/components/QuickCreateMenu";
import { GlobalSearch } from "@/components/shell/GlobalSearch";
import { HEADER_TITLE_SLOT } from "@/components/shell/HeaderTitle";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { ProductivityWidget } from "./ProductivityWidget";
import { UserMenu } from "./UserMenu";
import { AppSwitcher } from "./AppSwitcher";

interface HeaderProps {
  onLogout: () => void;
  /** After a successful check-out. */
  onCheckOut?: () => void;
  onPageChange: (page: string) => void;
}

/** Top bar: the same on every screen. Screens bring their own header and filters. */
export function Header({ onLogout, onCheckOut, onPageChange }: HeaderProps) {
  const isAdmin = useAppSelector(selectIsAdmin);

  return (
    <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4 sm:gap-3 md:px-6">
      <div className="flex min-w-0 items-center gap-4 lg:gap-6">
        {/* A screen can show its title here: see HeaderTitle. */}
        <div id={HEADER_TITLE_SLOT} className="min-w-0 shrink-0 empty:hidden max-md:hidden" />
        <GlobalSearch onPageChange={onPageChange} />
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <QuickCreateMenu />
        {/* Admins don't track their own time. */}
        {!isAdmin && <ProductivityWidget onCheckOut={onCheckOut} />}
        <NotificationsBell />
        <AppSwitcher />
        <UserMenu onLogout={onLogout} />
      </div>
    </header>
  );
}

export default Header;
