import React, { createContext, useContext, useEffect, useState } from "react";
import { loadAndApplyAccent } from "@/lib/accent";

type Theme = "light" | "dark" | "system";

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  actualTheme: "light" | "dark";
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const getStoredTheme = (): Theme => {
  if (typeof window === "undefined") return "system";
  const savedTheme = localStorage.getItem("theme");
  if (
    savedTheme === "light" ||
    savedTheme === "dark" ||
    savedTheme === "system"
  ) {
    return savedTheme;
  }
  return "system";
};

const resolveTheme = (preferredTheme: Theme): "light" | "dark" => {
  if (typeof window === "undefined") return "light";
  if (preferredTheme === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return preferredTheme;
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => getStoredTheme());
  const [actualTheme, setActualTheme] = useState<"light" | "dark">(() =>
    resolveTheme(getStoredTheme())
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateActualTheme = () => {
      if (theme === "system") {
        const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
          .matches
          ? "dark"
          : "light";
        setActualTheme(systemTheme);
      } else {
        setActualTheme(theme);
      }
    };

    updateActualTheme();

    // Listen for system theme changes
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (theme === "system") {
        updateActualTheme();
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [theme]);

  useEffect(() => {
    // Apply theme to document
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(actualTheme);

    // Save theme preference
    localStorage.setItem("theme", theme);
    localStorage.setItem("resolved-theme", actualTheme);

    // Re-apply tenant accent so primary / sidebar foreground stay readable
    // after theme class swaps (and after accent.ts contrast fixes).
    loadAndApplyAccent();
  }, [actualTheme, theme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === "theme" && event.newValue) {
        const nextTheme = event.newValue as Theme;
        if (nextTheme !== theme) {
          setThemeState(nextTheme);
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [theme]);

  const handleSetTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem("theme", newTheme);
    if (newTheme !== "system") {
      localStorage.setItem("resolved-theme", newTheme);
    }
  };

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme: handleSetTheme, actualTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
