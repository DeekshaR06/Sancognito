// Bundles the Lambda with esbuild. The banner lets bundled CommonJS libraries (AWS SDK) use require() inside an ES module.
import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  outfile: "dist/index.mjs",
  sourcemap: true,
  banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
});
console.log("bundled dist/index.mjs");
