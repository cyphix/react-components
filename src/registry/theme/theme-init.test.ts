import { afterEach, describe, expect, it, vi } from "vitest";
import type { IndexHtmlTransformHook } from "vite";
import { themeInitPlugin } from "./theme-init";

function initScript(options?: Parameters<typeof themeInitPlugin>[0]) {
  const transform = themeInitPlugin(options).transformIndexHtml as IndexHtmlTransformHook;
  const tags = transform.call(
    {} as ThisParameterType<IndexHtmlTransformHook>,
    "",
    {} as Parameters<IndexHtmlTransformHook>[1],
  );
  expect(tags).toEqual([{
    tag: "script",
    injectTo: "head-prepend",
    attrs: { "data-cyphix-theme-init": true },
    children: expect.any(String),
  }]);
  return (tags as { children: string }[])[0].children;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute("class");
  document.documentElement.removeAttribute("style");
});

describe("themeInitPlugin", () => {
  it.each([
    ["dark", false, "dark"],
    ["light", true, "light"],
    ["system", true, "dark"],
    ["system", false, "light"],
    [null, true, "dark"],
    ["invalid", false, "light"],
  ])("applies stored %s with system dark=%s", (stored, dark, expected) => {
    if (stored !== null) localStorage.setItem("test-color-mode", stored);
    const matchMedia = vi.fn(() => ({ matches: dark }));
    vi.stubGlobal("matchMedia", matchMedia);
    document.documentElement.className = "app light dark";

    new Function(initScript({ storageKey: "test-color-mode" }))();

    expect(document.documentElement.className).toBe(`app ${expected}`);
    expect(document.documentElement.style.colorScheme).toBe(expected);
    if (stored !== "dark" && stored !== "light") {
      expect(matchMedia).toHaveBeenCalledWith("(prefers-color-scheme: dark)");
    }
  });

  it("uses the shared default key and honors a forced mode and class mapping", () => {
    localStorage.setItem("theme", "dark");
    new Function(initScript())();
    expect(document.documentElement).toHaveClass("dark");

    document.documentElement.style.removeProperty("color-scheme");
    new Function(initScript({ forcedTheme: "light", value: { light: "day" }, enableColorScheme: false }))();
    expect(document.documentElement.className).toBe("day");
    expect(document.documentElement.style.colorScheme).toBe("");
  });

  it("uses the configured default if storage is blocked and does not terminate the HTML script", () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error(); });
    try {
      const script = initScript({ storageKey: "</script>", defaultTheme: "dark" });
      expect(script).not.toContain("</script>");
      new Function(script)();
      expect(getItem).toHaveBeenCalledWith("</script>");
      expect(document.documentElement).toHaveClass("dark");
    } finally {
      getItem.mockRestore();
    }
  });
});
