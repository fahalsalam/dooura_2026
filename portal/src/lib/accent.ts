/**
 * Dynamic accent (primary) color for Dooura.
 *
 * Tailwind maps `primary` → `var(--primary)` as a FULL color value (the theme
 * uses oklch(...) strings), so we can drop any valid CSS color — including a
 * hex — straight into `--primary`. Setting it inline on <html> overrides both
 * the light `:root` and `.dark` stylesheet values, so `bg-primary`,
 * `text-primary`, rings and the active sidebar item all recolor live.
 */

const STORAGE_KEY = "dooura:accent-hex";

// CSS variables that should track the chosen accent.
const ACCENT_VARS = ["--primary", "--sidebar-primary", "--ring", "--sidebar-ring"] as const;

/** Preset swatches shown in the Branding section (mirrors the CRM set). */
export const ACCENT_PRESETS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: "Indigo", hex: "#4F46E5" },
  { name: "Blue", hex: "#2563EB" },
  { name: "Green", hex: "#10B981" },
  { name: "Red", hex: "#EF4444" },
  { name: "Orange", hex: "#F97316" },
  { name: "Purple", hex: "#8B5CF6" },
  { name: "Teal", hex: "#0D9488" },
];

/** Normalize to `#rrggbb`, expanding `#rgb`. Returns null on invalid input. */
export function normalizeHex(v: string | null | undefined): string | null {
  if (!v) return null;
  const t = v.trim();
  if (/^#?[0-9a-fA-F]{6}$/.test(t)) return (t.startsWith("#") ? t : `#${t}`).toLowerCase();
  if (/^#?[0-9a-fA-F]{3}$/.test(t)) {
    const s = t.replace("#", "");
    return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`.toLowerCase();
  }
  return null;
}

/** Pick a readable foreground (white/near-black) for a given hex background. */
function readableForeground(hex: string): string {
  const s = hex.replace("#", "");
  const r = parseInt(s.slice(0, 2), 16) / 255;
  const g = parseInt(s.slice(2, 4), 16) / 255;
  const b = parseInt(s.slice(4, 6), 16) / 255;
  // Relative luminance (sRGB, simple gamma).
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.55 ? "#111111" : "#ffffff";
}

/** Apply a hex accent to the live UI. No-op on an invalid hex. */
export function applyAccentColor(hex: string): void {
  const norm = normalizeHex(hex);
  if (!norm) return;
  const root = document.documentElement.style;
  const fg = readableForeground(norm);
  ACCENT_VARS.forEach((v) => root.setProperty(v, norm));
  // Keep filled primary surfaces (buttons, active nav) readable in light + dark.
  root.setProperty("--primary-foreground", fg);
  root.setProperty("--sidebar-primary-foreground", fg);
}

/** Remove the override so the stylesheet's default accent takes over again. */
export function clearAccentColor(): void {
  const root = document.documentElement.style;
  [...ACCENT_VARS, "--primary-foreground", "--sidebar-primary-foreground"].forEach(
    (v) => root.removeProperty(v)
  );
}

/** Persist (or clear) the accent for instant re-apply on next boot. */
export function saveAccentColor(hex: string | null): void {
  try {
    const norm = normalizeHex(hex);
    if (norm) localStorage.setItem(STORAGE_KEY, norm);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode / quota — best effort */
  }
}

export function getSavedAccentColor(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Boot hook: re-apply the saved accent before first paint. */
export function loadAndApplyAccent(): void {
  const hex = getSavedAccentColor();
  if (hex) applyAccentColor(hex);
}
