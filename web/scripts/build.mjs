// Bundles the front end into map/site/app.js. The leaderboard key comes from the environment
// (CHEDDABOARDS_KEY, a GitHub secret on deploy); without it the build has no leaderboard.
import * as esbuild from "esbuild";

const options = {
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "esm",
  target: "es2024",
  minify: true,
  sourcemap: true,
  outfile: "../map/site/app.js",
  define: { __CHEDDABOARDS_KEY__: JSON.stringify(process.env.CHEDDABOARDS_KEY ?? "") },
  logLevel: "info",
};

if (process.argv.includes("--watch")) {
  await (await esbuild.context(options)).watch();
} else {
  await esbuild.build(options);
}
