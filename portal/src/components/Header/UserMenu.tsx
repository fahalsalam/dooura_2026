import { useState } from "react";
import { LogOut, Monitor, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/contexts/ThemeContext";
import { useSessionContext } from "@/context/SessionContext";
import { hasActiveWorkSession } from "@/lib/workSessionGuard";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";

const THEMES = [
  { key: "light", label: "Light", icon: Sun },
  { key: "dark", label: "Dark", icon: Moon },
  { key: "system", label: "Same as computer", icon: Monitor },
] as const;

const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "U";

/** Account menu: who is signed in, theme and sign-out. */
export function UserMenu({ onLogout }: { onLogout: () => void }) {
  const { theme, setTheme } = useTheme();
  const { checkOut } = useSessionContext();
  const user = useAppSelector(selectAuthUser);
  const isAdmin = useAppSelector(selectIsAdmin);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = user?.userName || "User";

  const askSignOut = () => {
    // Admins are not on the clock, so a running timer must not block sign-out.
    setCheckedIn(isAdmin ? false : hasActiveWorkSession());
    setDialogOpen(true);
  };

  const signOut = async () => {
    setBusy(true);
    try {
      if (checkedIn) await checkOut();
      setDialogOpen(false);
      onLogout();
    } catch (error) {
      toast.error(checkedIn ? "Check-out failed" : "Couldn't sign out", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="gap-2 px-1.5" aria-label={`Account: ${name}`}>
            <Avatar className="h-7 w-7">
              <AvatarFallback className="bg-selected text-xs font-semibold text-brand-ink">{initialsOf(name)}</AvatarFallback>
            </Avatar>
            <span className="hidden max-w-[140px] truncate lg:inline">{name}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <span className="block truncate font-semibold">{name}</span>
            <span className="block truncate text-muted-foreground">{user?.email}</span>
            {user?.role && <span className="block text-muted-foreground">{user.role}</span>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as typeof theme)}>
            {THEMES.map(({ key, label, icon: Icon }) => (
              <DropdownMenuRadioItem key={key} value={key}>
                <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={askSignOut} className="pl-8">
            <LogOut className="mr-2 h-4 w-4 text-muted-foreground" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={dialogOpen} onOpenChange={(open) => !busy && setDialogOpen(open)}>
        <AlertDialogContent className="sm:max-w-[420px]">
          <AlertDialogHeader>
            <AlertDialogTitle>{checkedIn ? "Check out and sign out?" : "Sign out of Dooura?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {checkedIn
                ? "Your work session is still open. Checking out saves today's hours, then signs you out."
                : "You'll need to sign in again next time."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <Button disabled={busy} onClick={() => void signOut()}>
              {checkedIn ? (busy ? "Checking out…" : "Check out and sign out") : busy ? "Signing out…" : "Sign out"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default UserMenu;
