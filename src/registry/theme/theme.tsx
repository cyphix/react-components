import { Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type Theme = "light" | "dark" | "system";

export interface VisualThemeOption {
  value: string;
  label: string;
}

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
  visualThemes?: readonly VisualThemeOption[];
  defaultVisualTheme?: string;
  forcedVisualTheme?: string;
  visualThemeStorageKey?: string;
}

interface ThemeContextValue {
  theme?: Theme;
  resolvedTheme?: Exclude<Theme, "system">;
  forcedTheme?: Exclude<Theme, "system">;
  setTheme: (theme: Theme) => void;
  visualTheme?: string;
  resolvedVisualTheme?: string;
  forcedVisualTheme?: string;
  visualThemes: readonly VisualThemeOption[];
  setVisualTheme: (visualTheme: string) => void;
}

const options = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const noVisualThemes: readonly VisualThemeOption[] = [];

function isTheme(value: string | null | undefined): value is Theme {
  return options.some((option) => option.value === value);
}

export function useTheme() {
  return useContext(ThemeContext);
}

const ThemeContext = createContext<ThemeContextValue>({
  setTheme: () => {},
  visualThemes: noVisualThemes,
  setVisualTheme: () => {},
});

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

function getStoredVisualTheme(storageKey: string) {
  try {
    return window.localStorage.getItem(storageKey) || undefined;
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
  visualThemes = noVisualThemes, defaultVisualTheme, forcedVisualTheme, visualThemeStorageKey,
}: ThemeProviderProps) {
  const [theme, updateTheme] = useState(() => getStoredTheme(storageKey) ?? defaultTheme);
  const systemTheme = useSyncExternalStore(subscribeToSystemTheme, getSystemTheme, () => undefined);
  const resolvedTheme = theme === "system" ? systemTheme : theme;
  const appliedTheme = forcedTheme ?? resolvedTheme;
  const resolvedVisualThemeStorageKey = visualThemeStorageKey ?? `${storageKey}-visual-theme`;
  const fallbackVisualTheme = defaultVisualTheme ?? visualThemes[0]?.value;

  function isValidVisualTheme(value: string | null | undefined) {
    return !!value && (
      value === defaultVisualTheme || value === forcedVisualTheme ||
      visualThemes.some((option) => option.value === value)
    );
  }

  const [visualTheme, updateVisualTheme] = useState(() => {
    const stored = getStoredVisualTheme(resolvedVisualThemeStorageKey);
    return isValidVisualTheme(stored) ? stored : fallbackVisualTheme;
  });
  const appliedVisualTheme = forcedVisualTheme ?? visualTheme;
  const managesVisualTheme = visualThemes.length > 0 || defaultVisualTheme !== undefined || forcedVisualTheme !== undefined;
  const visualThemeManaged = useRef(false);

  function setTheme(next: Theme) {
    updateTheme(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // The current tab still switches when storage is unavailable.
    }
  }

  function setVisualTheme(next: string) {
    if (!isValidVisualTheme(next)) return;
    updateVisualTheme(next);
    try {
      window.localStorage.setItem(resolvedVisualThemeStorageKey, next);
    } catch {
      // The current tab still switches when storage is unavailable.
    }
  }

  useEffect(() => {
    updateVisualTheme((current) => isValidVisualTheme(current) ? current : fallbackVisualTheme);
  }, [fallbackVisualTheme]);

  useEffect(() => {
    function syncTheme(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) {
        updateTheme(getStoredTheme(storageKey) ?? defaultTheme);
      }
      if (event.key === resolvedVisualThemeStorageKey || event.key === null) {
        const stored = getStoredVisualTheme(resolvedVisualThemeStorageKey);
        updateVisualTheme(isValidVisualTheme(stored) ? stored : fallbackVisualTheme);
      }
    }
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, [defaultTheme, fallbackVisualTheme, resolvedVisualThemeStorageKey, storageKey]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const classes = ["light", "dark", ...Object.values(value ?? {})].filter(Boolean);
    const activeClass = appliedTheme ? value?.[appliedTheme] ?? appliedTheme : undefined;
    const transitionStyle = disableTransitionOnChange ? document.createElement("style") : undefined;
    if (transitionStyle) {
      if (nonce) transitionStyle.nonce = nonce;
      transitionStyle.textContent = "*, *::before, *::after { transition: none !important; }";
      document.head.append(transitionStyle);
    }
    if (appliedTheme) {
      root.classList.remove(...classes);
      if (activeClass) root.classList.add(activeClass);
      if (enableColorScheme) root.style.colorScheme = appliedTheme;
    }
    if (managesVisualTheme) {
      visualThemeManaged.current = true;
      if (appliedVisualTheme) root.setAttribute("data-theme", appliedVisualTheme);
      else root.removeAttribute("data-theme");
    } else if (visualThemeManaged.current) {
      visualThemeManaged.current = false;
      root.removeAttribute("data-theme");
    }
    if (!transitionStyle) return;
    void window.getComputedStyle(root).colorScheme;
    const timer = window.setTimeout(() => transitionStyle.remove(), 0);
    return () => {
      window.clearTimeout(timer);
      transitionStyle.remove();
    };
  }, [appliedTheme, appliedVisualTheme, disableTransitionOnChange, enableColorScheme, managesVisualTheme, nonce, value]);

  return (
    <ThemeContext.Provider value={{
      theme, resolvedTheme, setTheme, forcedTheme,
      visualTheme, resolvedVisualTheme: appliedVisualTheme, forcedVisualTheme, visualThemes, setVisualTheme,
    }}>
      {keyboardShortcut && <ThemeShortcut />}
      {children}
    </ThemeContext.Provider>
  );
}

const subscribe = () => () => {};

export function ThemeToggle({ label = "Theme" }: { label?: string }) {
  const {
    theme, setTheme, forcedTheme, resolvedVisualTheme, forcedVisualTheme, visualThemes, setVisualTheme,
  } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const showColorModes = !forcedTheme;
  const showVisualThemes = !forcedVisualTheme && visualThemes.length > 0;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={label} disabled={!mounted || (!showColorModes && !showVisualThemes)} />}>
        <SunMoon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {showColorModes && (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Color mode</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={mounted ? theme : undefined} onValueChange={(value) => {
              if (isTheme(value)) setTheme(value);
            }}>
              {options.map(({ value, label, icon: Icon }) => (
                <DropdownMenuRadioItem key={value} value={value} closeOnClick><Icon /> {label}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        )}
        {showColorModes && showVisualThemes && <DropdownMenuSeparator />}
        {showVisualThemes && (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Visual theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={mounted ? resolvedVisualTheme : undefined} onValueChange={setVisualTheme}>
              {visualThemes.map(({ value, label }) => (
                <DropdownMenuRadioItem key={value} value={value} closeOnClick>{label}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
