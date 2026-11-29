import { readFile } from "node:fs/promises";
import { register } from "node:module";
import { fileURLToPath } from "node:url";

if (typeof globalThis.__JSX_LOADER_REGISTERED__ === "undefined") {
  globalThis.__JSX_LOADER_REGISTERED__ = true;
  register("./jsxLoader.mjs", import.meta.url);
}

let swcTransform;
async function getTransform() {
  if (!swcTransform) {
    const swc = await import("next/dist/build/swc/index.js");
    swcTransform = swc.transform;
  }
  return swcTransform;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") {
    return nextResolve("next/server.js", context);
  }
  const fromApp = context.parentURL && !context.parentURL.includes("node_modules");
  if (
    fromApp &&
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    !specifier.endsWith(".js") &&
    !specifier.endsWith(".mjs") &&
    !specifier.endsWith(".cjs") &&
    !specifier.endsWith(".json")
  ) {
    return nextResolve(`${specifier}.js`, context);
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith(".js") && (url.includes("/app/") || url.includes("\\app\\"))) {
    const source = await readFile(fileURLToPath(url), "utf8");
    const transform = await getTransform();
    const out = await transform(source, {
      jsc: {
        parser: { syntax: "ecmascript", jsx: true },
        transform: { react: { runtime: "automatic" } },
      },
      module: { type: "es6" },
    });
    return { format: "module", source: out.code, shortCircuit: true };
  }
  return nextLoad(url, context);
}
