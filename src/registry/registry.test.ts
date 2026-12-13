import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";
import manifest from "./registry.json";

interface ManifestItem {
  name: string;
  registryDependencies?: string[];
  files?: { path: string; type: string }[];
}

it("publishes cross-item imports under the aliases shadcn rewrites", () => {
  const items = manifest.items as unknown as ManifestItem[];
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
