import { Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { ThemeProvider as NextThemeProvider, useTheme as useNextTheme } from "next-themes";
import { type ComponentProps, useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type Theme = "light" | "dark" | "system";
export type ThemeProviderProps = Omit<ComponentProps<typeof NextThemeProvider>,
  "attribute" | "themes" | "enableSystem" | "defaultTheme" | "forcedTheme"
> & {
  defaultTheme?: Theme;
  forcedTheme?: Exclude<Theme, "system">;
  keyboardShortcut?: boolean;
};

const options = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

function isTheme(value: string | undefined): value is Theme {
  return options.some((option) => option.value === value);
}

export function useTheme() {
  const { theme, resolvedTheme, setTheme, forcedTheme } = useNextTheme();
  return {
    theme: isTheme(theme) ? theme : undefined,
    resolvedTheme: resolvedTheme === "light" || resolvedTheme === "dark" ? resolvedTheme : undefined,
    setTheme: setTheme as (theme: Theme) => void,
    forcedTheme,
  };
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

export function ThemeProvider({ children, keyboardShortcut = false, ...props }: ThemeProviderProps) {
  return (
    <NextThemeProvider attribute="class" enableSystem disableTransitionOnChange {...props}>
      {keyboardShortcut && <ThemeShortcut />}
      {children}
    </NextThemeProvider>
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
