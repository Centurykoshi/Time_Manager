"use client";

import * as React from "react";
import { toast } from "sonner";
import { isColorThemeId, type ColorThemeId } from "@/lib/color-themes";
import { ThemeAtmosphere } from "./ThemeAtmosphere";

type Theme = "light" | "dark";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  colorTheme: ColorThemeId;
  setColorTheme: (theme: ColorThemeId) => Promise<void>;
  loadColorTheme: () => Promise<void>;
};

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

const storageKey = "theme";
const colorThemeStorageKey = "color-theme";

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;

  document.documentElement.classList.toggle("dark", theme === "dark");
}

function applyColorTheme(colorTheme: ColorThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.colorTheme = colorTheme;
}

export function ThemeProvider({ children }: React.PropsWithChildren) {
  const [theme, setThemeState] = React.useState<Theme>("dark");
  const [colorTheme, setColorThemeState] = React.useState<ColorThemeId>("aurelion");
  const colorThemeRef = React.useRef<ColorThemeId>("aurelion");
  const colorThemeRequestRef = React.useRef(0);
  const isAlarmWindow = React.useSyncExternalStore(
    (onChange) => {
      window.addEventListener("popstate", onChange);
      return () => window.removeEventListener("popstate", onChange);
    },
    () => new URLSearchParams(window.location.search).get("alarm") === "1",
    () => false,
  );

  const setCurrentColorTheme = React.useCallback((nextTheme: ColorThemeId) => {
    colorThemeRef.current = nextTheme;
    setColorThemeState(nextTheme);
    applyColorTheme(nextTheme);
    window.localStorage.setItem(colorThemeStorageKey, nextTheme);
  }, []);

  const loadColorTheme = React.useCallback(async () => {
    const requestId = ++colorThemeRequestRef.current;
    try {
      const response = await fetch("/api/user-theme", { credentials: "same-origin" });
      if (response.status === 401) return;
      if (!response.ok) throw new Error("Unable to load your saved theme.");
      const data = (await response.json()) as { colorTheme?: unknown };
      if (requestId === colorThemeRequestRef.current && isColorThemeId(data.colorTheme)) {
        setCurrentColorTheme(data.colorTheme);
      }
    } catch (error) {
      console.error("Failed to load saved color theme:", error);
    }
  }, [setCurrentColorTheme]);

  const setColorTheme = React.useCallback(async (nextTheme: ColorThemeId) => {
    const previousTheme = colorThemeRef.current;
    const requestId = ++colorThemeRequestRef.current;
    setCurrentColorTheme(nextTheme);

    try {
      const response = await fetch("/api/user-theme", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ colorTheme: nextTheme }),
      });
      if (!response.ok) throw new Error("Your theme could not be saved. Please try again.");
      const data = (await response.json()) as { colorTheme?: unknown };
      if (!isColorThemeId(data.colorTheme)) throw new Error("The server returned an invalid theme.");
      if (requestId === colorThemeRequestRef.current) setCurrentColorTheme(data.colorTheme);
    } catch (error) {
      console.error("Failed to save selected color theme:", error);
      if (requestId === colorThemeRequestRef.current) setCurrentColorTheme(previousTheme);
      toast.error(error instanceof Error ? error.message : "Your theme could not be saved.");
    }
  }, [setCurrentColorTheme]);

  React.useEffect(() => {
    const storedTheme = window.localStorage.getItem(storageKey);
    const nextTheme: Theme = storedTheme === "light" ? "light" : "dark";
    applyTheme(nextTheme);

    const storedColorTheme = window.localStorage.getItem(colorThemeStorageKey);
    const stateUpdate = window.setTimeout(() => {
      setThemeState(nextTheme);
      if (isColorThemeId(storedColorTheme)) setCurrentColorTheme(storedColorTheme);
    }, 0);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey && (event.newValue === "light" || event.newValue === "dark")) {
        setThemeState(event.newValue);
        applyTheme(event.newValue);
      }
      if (event.key === colorThemeStorageKey && isColorThemeId(event.newValue)) {
        colorThemeRequestRef.current += 1;
        setCurrentColorTheme(event.newValue);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      window.clearTimeout(stateUpdate);
      window.removeEventListener("storage", handleStorage);
    };
  }, [setCurrentColorTheme]);

  React.useEffect(() => {
    applyTheme(theme);
    window.localStorage.setItem(storageKey, theme);
  }, [theme]);

  React.useEffect(() => {
    applyColorTheme(colorTheme);
  }, [colorTheme]);

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme: setThemeState,
      colorTheme,
      setColorTheme,
      loadColorTheme,
    }),
    [theme, colorTheme, setColorTheme, loadColorTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {!isAlarmWindow && <ThemeAtmosphere theme={colorTheme} />}
      <div className="relative z-10 min-h-screen">{children}</div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = React.useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider.");
  }

  return context;
}

