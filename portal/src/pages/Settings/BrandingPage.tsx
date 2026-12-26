import { TableShimmer } from "@/components/ui/content-shimmer";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { ImageIcon, Palette, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { SectionHeader } from "@/pages/Settings/SettingsControls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBranding, useUpdateBranding } from "@/hooks/useBranding";
import {
  ACCENT_PRESETS,
  applyAccentColor,
  saveAccentColor,
  normalizeHex,
} from "@/lib/accent";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";

const DEFAULT_ACCENT = "#4F46E5";

export default function BrandingPage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const { data: branding, isLoading } = useBranding();
  const updateMutation = useUpdateBranding();

  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_ACCENT);
  const [baseline, setBaseline] = useState("");

  useEffect(() => {
    if (!branding) return;
    const lu = branding.logoUrl ?? "";
    const pc = normalizeHex(branding.primaryColor) ?? DEFAULT_ACCENT;
    setLogoUrl(lu);
    setPrimaryColor(pc);
    setBaseline(JSON.stringify({ lu, pc }));
    applyAccentColor(pc);
    saveAccentColor(pc);
  }, [branding]);

  if (!isAdmin) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const dirty =
    baseline !== "" &&
    baseline !== JSON.stringify({ lu: logoUrl, pc: primaryColor });

  const handleAccent = (hex: string) => {
    const norm = normalizeHex(hex) ?? hex;
    setPrimaryColor(norm);
    applyAccentColor(norm);
    saveAccentColor(norm);
  };

  const handleCancel = () => {
    if (!branding) return;
    const pc = normalizeHex(branding.primaryColor) ?? DEFAULT_ACCENT;
    setLogoUrl(branding.logoUrl ?? "");
    setPrimaryColor(pc);
    applyAccentColor(pc);
    saveAccentColor(pc);
  };

  const handleSave = async () => {
    try {
      const res = await updateMutation.mutateAsync({
        logoUrl: logoUrl.trim() || null,
        primaryColor: normalizeHex(primaryColor) ?? DEFAULT_ACCENT,
        accentColor: normalizeHex(primaryColor) ?? DEFAULT_ACCENT,
        themeMode: "light",
      });
      const saved = res.data;
      if (saved) {
        const pc = normalizeHex(saved.primaryColor) ?? DEFAULT_ACCENT;
        applyAccentColor(pc);
        saveAccentColor(pc);
        setBaseline(
          JSON.stringify({
            lu: saved.logoUrl ?? "",
            pc,
          })
        );
      }
      toast.success("Branding saved.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not save branding.");
    }
  };

  const currentAccent = normalizeHex(primaryColor);
  const matchedPreset = ACCENT_PRESETS.find(
    (p) => normalizeHex(p.hex) === currentAccent
  );

  return (
    <div className="h-full overflow-y-auto">
      <SectionHeader
        icon={<Palette className="h-4 w-4 text-primary" />}
        title="Branding"
        subtitle="Organization · Accent color applies across the app"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCancel}
              disabled={!dirty || updateMutation.isLoading}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!dirty || updateMutation.isLoading}
            >
              {updateMutation.isLoading && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Save
            </Button>
          </>
        }
      />

      {isLoading ? (
        <TableShimmer />
      ) : (
        <div className="px-6 pb-6 pt-4">
        <div className="space-y-8 rounded-2xl border border-border/60 bg-card p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <section>
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <ImageIcon className="h-4 w-4 text-muted-foreground" /> Logo
            </h3>
            <p className="mb-4 text-xs text-muted-foreground">
              Shown on documents, emails, and the app header.
            </p>
            <div className="max-w-md space-y-1.5">
              <label className="text-xs font-medium">Logo URL</label>
              <Input
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://…/logo.png"
                className="h-10 rounded-xl text-sm"
                autoComplete="off"
              />
            </div>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border-2 border-dashed bg-muted/30 text-muted-foreground">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="max-h-full max-w-full object-contain p-1.5"
                  />
                ) : (
                  <ImageIcon className="h-7 w-7 opacity-40" />
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Paste a hosted image URL for now. Direct file upload can be added
                later.
              </p>
            </div>
          </section>

          <div className="border-t" />

          <section>
            <h3 className="mb-1 text-sm font-semibold">Accent color</h3>
            <p className="mb-4 text-xs text-muted-foreground">
              The primary color used across the entire app. Changes preview
              instantly; click Save to keep them.
            </p>
            <div className="flex flex-wrap gap-5">
              {ACCENT_PRESETS.map((p) => {
                const selected = matchedPreset?.hex === p.hex;
                return (
                  <button
                    key={p.hex}
                    type="button"
                    onClick={() => handleAccent(p.hex)}
                    className="group flex flex-col items-center gap-1.5"
                  >
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-full transition-transform group-hover:scale-105 ${
                        selected ? "ring-2 ring-foreground ring-offset-2" : ""
                      }`}
                      style={{ backgroundColor: p.hex }}
                    >
                      {selected && <Check className="h-5 w-5 text-white" />}
                    </span>
                    <span className="text-xs">{p.name}</span>
                  </button>
                );
              })}
              <div className="flex flex-col items-center gap-1.5">
                <label
                  title="Pick a custom color"
                  className={`relative h-11 w-11 cursor-pointer overflow-hidden rounded-full border transition-transform hover:scale-105 ${
                    !matchedPreset && currentAccent
                      ? "ring-2 ring-foreground ring-offset-2"
                      : ""
                  }`}
                  style={{ backgroundColor: currentAccent ?? DEFAULT_ACCENT }}
                >
                  <input
                    type="color"
                    value={currentAccent ?? DEFAULT_ACCENT}
                    onInput={(e) =>
                      handleAccent((e.target as HTMLInputElement).value)
                    }
                    onChange={(e) => handleAccent(e.target.value)}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <span className="text-xs">Custom</span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Hex</span>
              <input
                type="text"
                value={primaryColor}
                placeholder={DEFAULT_ACCENT}
                spellCheck={false}
                onChange={(e) => {
                  const raw = e.target.value;
                  setPrimaryColor(raw);
                  const norm = normalizeHex(raw);
                  if (norm) {
                    applyAccentColor(norm);
                    saveAccentColor(norm);
                  }
                }}
                className="w-32 rounded-md border bg-background px-2 py-1 font-mono text-xs uppercase outline-none focus:ring-2 focus:ring-primary/30"
              />
              {currentAccent && (
                <span
                  className="h-5 w-5 rounded-full border"
                  style={{ backgroundColor: currentAccent }}
                />
              )}
            </div>
          </section>
        </div>
        </div>
      )}
    </div>
  );
}
