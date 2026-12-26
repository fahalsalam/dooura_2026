import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useCreateSite } from "@/hooks/useCreateSite";
import { useUpdateSite } from "@/hooks/useUpdateSite";
import type { SiteDto } from "@/types/site";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

function extractApiMessage(err: unknown, fallback: string): string {
  if (
    err &&
    typeof err === "object" &&
    "response" in err &&
    err.response &&
    typeof err.response === "object" &&
    "data" in err.response &&
    err.response.data &&
    typeof err.response.data === "object" &&
    "message" in err.response.data
  ) {
    return String((err.response.data as { message?: unknown }).message);
  }
  return fallback;
}

type SiteSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, the sheet edits this site; otherwise it creates a new one. */
  site?: SiteDto | null;
};

export function SiteSheet({ open, onOpenChange, site }: SiteSheetProps) {
  const isEdit = Boolean(site);
  const createMutation = useCreateSite();
  const updateMutation = useUpdateSite();

  const [siteName, setSiteName] = useState("");
  const [siteCode, setSiteCode] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    setSiteName(site?.siteName ?? "");
    setSiteCode(site?.siteCode ?? "");
    setAddress(site?.address ?? "");
    setCity(site?.city ?? "");
    setContactPerson(site?.contactPerson ?? "");
    setContactPhone(site?.contactPhone ?? "");
    setIsActive(site?.isActive ?? true);
  }, [open, site]);

  const saving = createMutation.isLoading || updateMutation.isLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = siteName.trim();
    if (!name) {
      toast.error("Enter a site name.");
      return;
    }

    // Optional fields are always sent (as "" when blank) so clearing one sticks —
    // the backend treats an absent key as "leave unchanged" and "" as "clear".
    const body = {
      siteName: name,
      siteCode: siteCode.trim(),
      address: address.trim(),
      city: city.trim(),
      contactPerson: contactPerson.trim(),
      contactPhone: contactPhone.trim(),
      isActive,
    };

    try {
      if (isEdit && site) {
        await updateMutation.mutateAsync({
          siteId: site.siteId,
          body: { siteId: site.siteId, ...body },
        });
        toast.success("Site updated.");
      } else {
        await createMutation.mutateAsync(body);
        toast.success("Site created.");
      }
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error(
        extractApiMessage(
          err,
          isEdit ? "Could not update site." : "Could not create site."
        )
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full max-w-md flex-col gap-0 border-l p-0 sm:max-w-md"
      >
        <form onSubmit={handleSubmit} className="flex h-full flex-col overflow-hidden">
          <SheetHeader className="border-b px-6 py-4 text-left">
            <SheetTitle>{isEdit ? "Edit site" : "Add site"}</SheetTitle>
            <SheetDescription>
              {isEdit
                ? "Update this site's details or status."
                : "Create a site. It becomes selectable on the project form."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
            <div className="grid gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="space-y-2">
                <Label htmlFor="siteNameSheet" className="text-xs font-semibold">
                  Site name *
                </Label>
                <Input
                  id="siteNameSheet"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="e.g. Marina Tower Level 12"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="siteCodeSheet" className="text-xs font-semibold">
                  Site code
                </Label>
                <Input
                  id="siteCodeSheet"
                  value={siteCode}
                  onChange={(e) => setSiteCode(e.target.value)}
                  placeholder="e.g. MT12"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="siteAddressSheet" className="text-xs font-semibold">
                  Address
                </Label>
                <Input
                  id="siteAddressSheet"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street / building"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="siteCitySheet" className="text-xs font-semibold">
                  City
                </Label>
                <Input
                  id="siteCitySheet"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Dubai"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="grid gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                Site contact
              </p>

              <div className="space-y-2">
                <Label htmlFor="siteContactSheet" className="text-xs font-semibold">
                  Contact person
                </Label>
                <Input
                  id="siteContactSheet"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Name of the person on site"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sitePhoneSheet" className="text-xs font-semibold">
                  Contact phone
                </Label>
                <Input
                  id="sitePhoneSheet"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="e.g. +971 50 000 0000"
                  className="h-10 rounded-xl text-sm"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/80 bg-muted/40 px-3 py-2">
              <div>
                <p className="text-xs font-semibold">Active</p>
                <p className="text-[11px] text-muted-foreground">
                  Inactive sites are hidden from the project form.
                </p>
              </div>
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
                aria-label="Active"
              />
            </div>
          </div>

          <SheetFooter className="border-t bg-background px-6 py-4 sm:flex-row sm:justify-end sm:space-x-2">
            <Button
              type="button"
              variant="outline"
              className="h-9"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9"
              disabled={saving}
            >
              {saving ? "Saving…" : isEdit ? "Save changes" : "Create site"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
