import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";
import manifest from "./registry.json";

interface ManifestItem {
  name: string;
  registryDependencies?: string[];
  files?: { path: string; type: string }[];
  cssVars?: { theme?: Record<string, string> };
  css?: Record<string, unknown>;
}

const items = manifest.items as unknown as ManifestItem[];

it("publishes cross-item imports under the aliases shadcn rewrites", () => {
  const aliases: Record<string, string> = {
    "registry:ui": "ui",
    "registry:lib": "lib",
    "registry:hook": "hooks",
  };

  for (const item of items) {
    const dependencies = items.filter(({ name }) =>
      item.registryDependencies?.includes(`cyphix/react-components/${name}`));
    const files = [item, ...dependencies].flatMap(({ files }) => files ?? []);

    for (const file of item.files ?? []) {
      const source = readFileSync(new URL(file.path, import.meta.url), "utf8");
      for (const { fileName } of ts.preProcessFile(source, true).importedFiles) {
        if (!fileName.startsWith("@/registry/")) continue;

        const path = fileName.slice("@/registry/".length);
        const target = files.find(({ path: sourcePath }) => sourcePath.replace(/\.tsx?$/, "") === path);
        expect(target, `${file.path}: ${fileName} must be published by this item or a dependency`).toBeDefined();
        expect(path.split("/").slice(0, 2).join("/"), `${file.path}: ${fileName}`)
          .toBe(`default/${aliases[target!.type]}`);
      }
    }
  }
});

it("keeps the neutral visual theme scoped and runtime-dynamic", () => {
  const item = items.find(({ name }) => name === "cyphix-neutral-theme");
  expect(item).toBeDefined();

  const selectors = Object.keys(item?.css ?? {});
  const light = ":root:not([data-theme]), [data-theme=\"cyphix-neutral-theme\"]";
  const dark = ".dark:not([data-theme]), .dark[data-theme=\"cyphix-neutral-theme\"]";
  expect(selectors).not.toContain(":root");
  expect(selectors).not.toContain(".dark");
  expect(selectors.indexOf(light)).toBeGreaterThanOrEqual(0);
  expect(selectors.indexOf(light)).toBeLessThan(selectors.indexOf(dark));
  expect(item?.cssVars?.theme?.["font-sans"]).toContain("--cyphix-font-sans");
});
