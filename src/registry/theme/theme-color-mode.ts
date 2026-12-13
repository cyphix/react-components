declare const window: {
  localStorage: { getItem(key: string): string | null };
  matchMedia(query: string): { matches: boolean };
};

declare const document: {
  documentElement: {
    classList: { add(name: string): void; remove(...names: string[]): void };
    style: { colorScheme: string };
  };
};

export type Theme = "light" | "dark" | "system";
type ResolvedTheme = Exclude<Theme, "system">;

export interface ColorModeOptions {
  storageKey?: string;
  defaultTheme?: Theme;
  forcedTheme?: ResolvedTheme;
  enableColorScheme?: boolean;
  value?: Record<string, string>;
}

export function createColorMode({
  storageKey = "theme", defaultTheme = "system", forcedTheme, enableColorScheme = true, value,
}: ColorModeOptions = {}) {
  return {
    storageKey,
    systemQuery: "(prefers-color-scheme: dark)",
    isTheme(stored: string | null | undefined): stored is Theme {
      return stored === "light" || stored === "dark" || stored === "system";
    },
    read() {
      try {
        const stored = window.localStorage.getItem(storageKey);
        if (this.isTheme(stored)) return stored;
      } catch {
        // Storage is not always available.
      }
      return defaultTheme;
    },
    system(): ResolvedTheme {
      return window.matchMedia(this.systemQuery).matches ? "dark" : "light";
    },
    resolve(theme: Theme, system: ResolvedTheme | undefined) {
      return theme === "system" ? system : theme;
    },
    apply(resolvedTheme: ResolvedTheme | undefined) {
      const theme = forcedTheme ?? resolvedTheme;
      if (!theme) return;
      const root = document.documentElement;
      const classes = ["light", "dark", ...Object.values(value ?? {})].filter(Boolean);
      const activeClass = value?.[theme] ?? theme;
      root.classList.remove(...classes);
      if (activeClass) root.classList.add(activeClass);
      if (enableColorScheme) root.style.colorScheme = theme;
    },
    init() {
      const theme = this.read();
      this.apply(this.resolve(theme, theme === "system" ? this.system() : undefined));
    },
  };
}
