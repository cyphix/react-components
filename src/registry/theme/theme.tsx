import { Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type Theme = "light" | "dark" | "system";
export interface ThemeProviderProps {
  children?: ReactNode;
  defaultTheme?: Theme;
  forcedTheme?: Exclude<Theme, "system">;
  keyboardShortcut?: boolean;
  storageKey?: string;
  enableColorScheme?: boolean;
  disableTransitionOnChange?: boolean;
  value?: Record<string, string>;
  nonce?: string;
}

const options = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

function isTheme(value: string | null | undefined): value is Theme {
  return options.some((option) => option.value === value);
}

export function useTheme() {
  return useContext(ThemeContext);
}

const ThemeContext = createContext<{
  theme?: Theme;
  resolvedTheme?: Exclude<Theme, "system">;
  forcedTheme?: Exclude<Theme, "system">;
  setTheme: (theme: Theme) => void;
}>({ setTheme: () => {} });

const systemQuery = "(prefers-color-scheme: dark)";

function subscribeToSystemTheme(onChange: () => void) {
  const media = window.matchMedia(systemQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSystemTheme() {
  return window.matchMedia(systemQuery).matches ? "dark" : "light";
}

function getStoredTheme(storageKey: string) {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (isTheme(stored)) return stored;
  } catch {
    return undefined;
  }
}

function ThemeShortcut() {
  const { forcedTheme, resolvedTheme, setTheme } = useTheme();
  useEffect(() => {
    if (forcedTheme) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (
        event.defaultPrevented || event.repeat || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.key.toLowerCase() !== "d" ||
        (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest("input, textarea, select")))
      ) return;
      setTheme(resolvedTheme === "dark" ? "light" : "dark");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [forcedTheme, resolvedTheme, setTheme]);
  return null;
}

export function ThemeProvider({
  children, keyboardShortcut = false, defaultTheme = "system", forcedTheme,
  storageKey = "theme", enableColorScheme = true, disableTransitionOnChange = true, value, nonce,
}: ThemeProviderProps) {
  const [theme, updateTheme] = useState(() => getStoredTheme(storageKey) ?? defaultTheme);
  const systemTheme = useSyncExternalStore(subscribeToSystemTheme, getSystemTheme, () => undefined);
  const resolvedTheme = theme === "system" ? systemTheme : theme;
  const appliedTheme = forcedTheme ?? resolvedTheme;

  function setTheme(next: Theme) {
    updateTheme(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // The current tab still switches when storage is unavailable.
    }
  }

  useEffect(() => {
    function syncTheme(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) {
        updateTheme(getStoredTheme(storageKey) ?? defaultTheme);
      }
    }
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, [defaultTheme, storageKey]);

  useLayoutEffect(() => {
    if (!appliedTheme) return;
    const root = document.documentElement;
    const classes = ["light", "dark", ...Object.values(value ?? {})].filter(Boolean);
    const activeClass = value?.[appliedTheme] ?? appliedTheme;
    const transitionStyle = disableTransitionOnChange ? document.createElement("style") : undefined;
    if (transitionStyle) {
      if (nonce) transitionStyle.nonce = nonce;
      transitionStyle.textContent = "*, *::before, *::after { transition: none !important; }";
      document.head.append(transitionStyle);
    }
    root.classList.remove(...classes);
    if (activeClass) root.classList.add(activeClass);
    if (enableColorScheme) root.style.colorScheme = appliedTheme;
    if (!transitionStyle) return;
    void window.getComputedStyle(root).colorScheme;
    const timer = window.setTimeout(() => transitionStyle.remove(), 0);
    return () => {
      window.clearTimeout(timer);
      transitionStyle.remove();
    };
  }, [appliedTheme, disableTransitionOnChange, enableColorScheme, nonce, value]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, forcedTheme }}>
      {keyboardShortcut && <ThemeShortcut />}
      {children}
    </ThemeContext.Provider>
  );
}

const subscribe = () => () => {};

export function ThemeToggle({ label = "Theme" }: { label?: string }) {
  const { theme, setTheme, forcedTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={label} disabled={!mounted || !!forcedTheme} />}>
        <SunMoon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={mounted ? theme : undefined} onValueChange={(value) => {
          if (isTheme(value)) setTheme(value);
        }}>
          {options.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick><Icon /> {label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
