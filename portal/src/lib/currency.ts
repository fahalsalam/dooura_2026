import { useSyncExternalStore } from "react";

/**
 * Tenant currency for Dooura.
 *
 * The currency is NOT a Dooura setting — it comes from the shared company
 * profile in the Identity Server (`regionalSettings.baseCurrency`), the same
 * record CRM / HRMS / ERP read. `CurrencyProvider` pushes it in here after
 * login; everything that renders money reads it back out.
 *
 * Why a module-level store rather than plain context: plenty of money is
 * formatted in helper functions that sit OUTSIDE components, so they need a
 * value they can reach without hooks. Components subscribe via `useCurrency()`
 * so they still re-render the moment the real currency arrives.
 *
 * Mirrors `lib/accent.ts`: the last known value is cached in localStorage and
 * restored before first paint, so returning users never see a wrong symbol.
 */

const STORAGE_KEY = "dooura:currency";

export interface CurrencyInfo {
  /** ISO 4217 code, e.g. "AED". Null until the company profile has loaded. */
  code: string | null;
  /** Digits after the decimal point, from the company profile. */
  decimals: number;
}

/**
 * Deliberately starts with NO code. Showing a plausible-but-wrong symbol (a "$"
 * on an AED tenant) is worse than showing a bare number for a moment, so an
 * unknown currency formats as a plain number instead of guessing.
 */
const UNKNOWN: CurrencyInfo = { code: null, decimals: 2 };

let current: CurrencyInfo = UNKNOWN;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Restore the cached currency before first paint (called from main.tsx). */
export function loadCachedCurrency(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<CurrencyInfo>;
    if (typeof parsed.code === "string" && parsed.code) {
      current = {
        code: parsed.code,
        decimals: typeof parsed.decimals === "number" ? parsed.decimals : 2,
      };
    }
  } catch {
    /* corrupt or unavailable storage — fall back to unknown */
  }
}

/** Set the tenant currency and remember it for the next boot. */
export function setCurrency(code: string | null | undefined, decimals?: number): void {
  const next: CurrencyInfo = {
    code: code?.trim() ? code.trim().toUpperCase() : null,
    decimals: typeof decimals === "number" && decimals >= 0 ? decimals : current.decimals,
  };
  if (next.code === current.code && next.decimals === current.decimals) return;
  current = next;
  try {
    if (next.code) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    // Another company may have signed in on this browser before.
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable — in-memory value still works for this session */
  }
  emit();
}

export function getCurrency(): CurrencyInfo {
  return current;
}

/**
 * Money as a display string, e.g. "AED 1,234.00".
 *
 * Uses Intl so the symbol/placement is correct per currency without us keeping
 * a symbol table. While the currency is still unknown it returns a plain
 * grouped number rather than inventing a symbol.
 */
export function formatCurrency(
  value: number | null | undefined,
  opts?: { decimals?: number; compact?: boolean }
): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  const decimals = opts?.decimals ?? current.decimals;

  const base: Intl.NumberFormatOptions = opts?.compact
    ? { notation: "compact", maximumFractionDigits: 1 }
    : { minimumFractionDigits: decimals, maximumFractionDigits: decimals };

  if (!current.code) {
    return new Intl.NumberFormat(undefined, base).format(n);
  }

  try {
    return new Intl.NumberFormat(undefined, {
      ...base,
      style: "currency",
      currency: current.code,
      currencyDisplay: "narrowSymbol",
    }).format(n);
  } catch {
    // An unknown/invalid ISO code makes Intl throw — degrade to "CODE 1,234.00".
    return `${current.code} ${new Intl.NumberFormat(undefined, base).format(n)}`;
  }
}

/** Just the symbol (or the code when there's no distinct symbol). "" if unknown. */
export function getCurrencySymbol(): string {
  if (!current.code) return "";
  try {
    const parts = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: current.code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? current.code;
  } catch {
    return current.code;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Reactive access for components. Subscribing matters: a component that renders
 * before the company profile resolves must re-render once it does, or it would
 * be stuck showing the un-prefixed fallback.
 */
export function useCurrency() {
  const info = useSyncExternalStore(subscribe, getCurrency, getCurrency);
  return {
    code: info.code,
    decimals: info.decimals,
    symbol: getCurrencySymbol(),
    format: formatCurrency,
  };
}
