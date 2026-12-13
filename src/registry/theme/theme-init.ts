import type { Plugin } from "vite";
import { type ColorModeOptions, createColorMode } from "./theme-color-mode.ts";

export function themeInitPlugin(options: ColorModeOptions = {}): Plugin {
  const config = JSON.stringify(options).replaceAll("<", "\\u003c");
  return {
    name: "cyphix-theme-init",
    transformIndexHtml() {
      return [{
        tag: "script",
        injectTo: "head-prepend",
        attrs: { "data-cyphix-theme-init": true },
        children: `(${createColorMode.toString()})(${config}).init();`,
      }];
    },
  };
}
