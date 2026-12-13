import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "./theme";

const visualThemes = [
  { value: "neutral-theme", label: "Neutral" },
  { value: "alt-theme", label: "Alt" },
] as const;

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.classList.remove("light", "dark");
  document.documentElement.style.removeProperty("color-scheme");
});

function VisualThemeProbe() {
  const { visualTheme, setVisualTheme } = useTheme();
  return (
    <>
      <output>{visualTheme}</output>
      <button type="button" onClick={() => setVisualTheme("alt-theme")}>Choose alt</button>
      <button type="button" onClick={() => setVisualTheme("missing-theme")}>Choose missing</button>
    </>
  );
}

describe("ThemeProvider visual themes", () => {
  it("leaves an externally managed data-theme attribute alone when visual themes are not configured", () => {
    document.documentElement.setAttribute("data-theme", "external-theme");

    render(<ThemeProvider><div /></ThemeProvider>);

    expect(document.documentElement).toHaveAttribute("data-theme", "external-theme");
  });

  it("removes the root attribute if visual-theme management is removed", () => {
    const { rerender } = render(<ThemeProvider visualThemes={visualThemes}><div /></ThemeProvider>);
    expect(document.documentElement).toHaveAttribute("data-theme", "neutral-theme");

    rerender(<ThemeProvider><div /></ThemeProvider>);

    expect(document.documentElement).not.toHaveAttribute("data-theme");
  });

  it("falls back to the default visual theme when storage contains a value that is not selectable", () => {
    window.localStorage.setItem("test-app-visual-theme", "missing-theme");

    render(<ThemeProvider storageKey="test-app" visualThemes={visualThemes}><div /></ThemeProvider>);

    expect(document.documentElement).toHaveAttribute("data-theme", "neutral-theme");
  });

  it("updates the root attribute and storage when selecting a valid visual theme", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider storageKey="test-app" visualThemes={visualThemes}>
        <VisualThemeProbe />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Choose alt" }));

    expect(screen.getByText("alt-theme")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "alt-theme");
    expect(window.localStorage.getItem("test-app-visual-theme")).toBe("alt-theme");
  });

  it("ignores invalid visual theme selections", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider storageKey="test-app" visualThemes={visualThemes}>
        <VisualThemeProbe />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Choose missing" }));

    expect(screen.getByText("neutral-theme")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "neutral-theme");
    expect(window.localStorage.getItem("test-app-visual-theme")).toBeNull();
  });

  it("synchronizes visual theme changes from other tabs", () => {
    render(<ThemeProvider storageKey="test-app" visualThemes={visualThemes}><div /></ThemeProvider>);

    window.localStorage.setItem("test-app-visual-theme", "alt-theme");
    fireEvent(window, new StorageEvent("storage", {
      key: "test-app-visual-theme",
      newValue: "alt-theme",
    }));

    expect(document.documentElement).toHaveAttribute("data-theme", "alt-theme");
  });
});
