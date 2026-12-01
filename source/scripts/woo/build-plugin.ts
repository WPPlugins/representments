/**
 * Builds the WooCommerce plugin's admin app into its assets folder, and with
 * --zip packages the plugin for upload. WordPress.org guideline 4 asks for
 * human-readable code, and the repository is private, so the bundle is left
 * unminified and every one of our files it was built from is copied into the
 * plugin's source/ folder. The readme points there.
 *
 *   npx tsx scripts/woo/build-plugin.ts [--zip]
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { build, type BuildOptions } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { scopeToApp } from "./scope-css";
import { SERVER_ONLY_MODULES } from "../../src/lib/ratio-radar/server-only-modules";

const ROOT = resolve(__dirname, "../..");
const PLUGIN = join(ROOT, "integrations/woocommerce/representments");
const ASSETS = join(PLUGIN, "assets");
const SOURCE = join(PLUGIN, "source");

/** No remote fonts in a plugin: the faces ship in assets/fonts, both under the SIL Open Font License, which travels with them. */
export const FONT_FILES: [string, string][] = [
  [join(ROOT, "public/brand/fonts/Newsreader-500.ttf"), "Newsreader-500.ttf"],
  [join(ROOT, "public/brand/fonts/Newsreader-OFL.txt"), "Newsreader-OFL.txt"],
  [join(ROOT, "remotion/public/fonts/Geist-Variable.woff2"), "Geist-Variable.woff2"],
  [join(ROOT, "public/brand/fonts/Geist-OFL.txt"), "Geist-OFL.txt"],
];

/**
 * Rive Marlo (src/app/radar/_components/marlo-rive.tsx): his file and the
 * @rive-app/canvas-lite runtime's wasm, shipped in assets/marlo/ so nothing
 * loads from a CDN. The app finds them through window.REPRESENTMENTS.assets.
 */
export const MARLO_FILES: [string, string][] = [
  [join(ROOT, "public/brand/marlo/marlo.riv"), "marlo.riv"],
  [join(ROOT, "public/brand/marlo/rive.wasm"), "rive.wasm"],
];

/**
 * React comes from WordPress, never from the bundle (guideline 13, and Plugin
 * Check's inlined_react_dom error): each import reads the global that WP's
 * react, react-dom and react-jsx-runtime scripts define.
 */
export const WP_REACT_GLOBALS: Record<string, string> = {
  react: "React",
  "react-dom": "ReactDOM",
  "react-dom/client": "ReactDOM",
  "react/jsx-runtime": "ReactJSXRuntime",
};

const wpReact = {
  name: "wp-react",
  setup(b: { onResolve: Function; onLoad: Function }) {
    b.onResolve({ filter: /^react(-dom)?(\/client|\/jsx-runtime)?$/ }, (a: { path: string }) => ({ path: a.path, namespace: "wp-react" }));
    b.onLoad({ filter: /.*/, namespace: "wp-react" }, (a: { path: string }) => ({ contents: `module.exports = window.${WP_REACT_GLOBALS[a.path]};`, loader: "js" }));
  },
};

export function bundleOptions(outfile: string): BuildOptions & { metafile: true } {
  return {
    absWorkingDir: ROOT,
    entryPoints: ["src/woo-app/main.tsx"],
    outfile,
    bundle: true,
    format: "iife",
    target: "es2020",
    minify: false,
    metafile: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    alias: { "next/link": join(ROOT, "src/woo-app/next-link-shim.tsx"), "@sentry/nextjs": join(ROOT, "src/woo-app/sentry-shim.ts"), "@": join(ROOT, "src") },
    plugins: [wpReact as never],
    logLevel: "warning",
  };
}

/**
 * The Decide engine. Measure is computed on the store's own site, so the
 * plugin carries all of Measure's code. Decide is part of the representments.com
 * service: its verdicts come from the server-side rule library and the outcome
 * data behind it, which do not run in the plugin. These are those server
 * modules, and the build refuses to write a plugin that contains any of them.
 */
// Shared with the browser guard (engine-stays-on-server.test.ts) so the two
// lists cannot drift. The demo generator and fixtures are server-only too.
const ENGINE = SERVER_ONLY_MODULES;

export function engineFilesIn(files: string[]): string[] {
  return files.filter((path) => ENGINE.test(path));
}

/**
 * Our server's code. WordPress.org mirrors every plugin in public SVN, so the
 * letter engine, the database schema and the clients that hold keys or call a
 * platform stay out of the bundle and out of source/. The browser needs none of
 * them: it talks only to the plugin's own REST routes.
 */
const PRIVATE = /^src\/lib\/(atlas|knowledge|internal|shopify|stripe-app|email|woo|inbound|ops|analytics)\/|^src\/app\/(api|radar\/api)\/|^src\/lib\/ratio-radar\/(shopify|stripe)\/(config|ingest|prior-transactions)\.ts$|ratio-radar\/ga4-funnel\.ts$|database\.types\.ts$/;

export function privateFilesIn(files: string[]): string[] {
  return files.filter((path) => PRIVATE.test(path));
}

/** Our files in the bundle; dependencies are named in source/README.txt with their versions instead. */
export function sourceFilesFrom(inputs: Record<string, unknown>): string[] {
  // "<define:...>" and "wp-react:react" are esbuild's own virtual modules, not files.
  return Object.keys(inputs).filter((path) => !path.includes("node_modules/") && !path.startsWith("<") && !/^[a-z-]+:/.test(path));
}

/** The stylesheets app.css is built from, so it can be rebuilt from source/. */
export const CSS_SOURCES = ["src/woo-app/app.css", "src/app/radar/radar.css", "src/app/radar/_skin/skin.css", "src/app/radar/_skin/stage-a.css", "src/app/radar/_skin/marlo.css"];

/** The tools this script imports, plus Tailwind, which they compile into app.css. */
export const BUILD_TOOLS = ["esbuild", "postcss", "@tailwindcss/postcss", "tailwindcss"];

/** A package's exact version, as the root package-lock.json pins it. */
export function lockedVersion(name: string): string {
  const lock = JSON.parse(readFileSync(join(ROOT, "package-lock.json"), "utf8")) as { packages: Record<string, { version?: string }> };
  const version = lock.packages[`node_modules/${name}`]?.version;
  if (!version) throw new Error(`package-lock.json pins no version of ${name}`);
  return version;
}

/** source/README.txt. Tailwind is compiled into app.css, so it is named whatever the JS bundle holds. */
export function sourceReadme(bundled: string[]): string {
  const tailwind = lockedVersion("tailwindcss");
  return [
    "The TypeScript source of assets/app.js and assets/app.css, as bundled.",
    "assets/app.js is built from src/woo-app/main.tsx by scripts/woo/build-plugin.ts",
    "with esbuild (unminified), and assets/app.css from src/woo-app/app.css with Tailwind,",
    "followed by the CSS esbuild writes for the CSS modules it bundles (Marlo's face).",
    "",
    "React is not bundled: the app uses the copy WordPress loads through its react,",
    "react-dom and react-jsx-runtime scripts.",
    "",
    "Open-source packages in the bundle, at these versions:",
    ...bundled.map((d) => `  ${d}`),
    `  tailwindcss ${tailwind} (MIT), compiled into assets/app.css`,
    "",
    "To rebuild, install these build tools at these exact versions:",
    ...BUILD_TOOLS.map((name) => `  ${name}@${lockedVersion(name)}`),
    "",
  ].join("\n");
}

/**
 * Adds the files the bundled ones import for types only. esbuild drops those, so
 * the metafile never lists them, but a reader needs them to follow the code.
 */
export function withTypeImports(files: string[], read: (path: string) => string | null): string[] {
  const out = new Set(files);
  const queue = [...files];
  while (queue.length) {
    const file = queue.pop() as string;
    const text = read(file);
    if (text === null) continue;
    for (const m of text.matchAll(/from\s+["']((?:\.\.?\/|@\/)[^"']+)["']/g)) {
      const spec = m[1];
      const base = spec.startsWith("@/") ? join("src", spec.slice(2)) : join(dirname(file), spec);
      const hit = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((ext) => base + ext).find((c) => /\.tsx?$/.test(c) && read(c) !== null);
      // A type from the engine or the server stays behind: its file holds that code too.
      if (hit && !out.has(hit) && !ENGINE.test(hit) && !PRIVATE.test(hit)) {
        out.add(hit);
        queue.push(hit);
      }
    }
  }
  return [...out];
}

function dependencyVersions(inputs: Record<string, unknown>): string[] {
  const roots = new Map<string, string>();
  for (const path of Object.keys(inputs)) {
    const m = path.match(/^(.*node_modules\/((?:@[^/]+\/)?[^/]+))\//);
    if (m) roots.set(m[2], m[1]);
  }
  return [...roots.keys()].sort().map((name) => {
    const pkg = JSON.parse(readFileSync(join(ROOT, roots.get(name) as string, "package.json"), "utf8")) as { version: string };
    return `${name}@${pkg.version}`;
  });
}

/** The admin app's stylesheet, scoped to its mount point. */
export async function buildCss(): Promise<string> {
  const entry = join(ROOT, "src/woo-app/app.css");
  const css = await postcss([tailwind({ base: ROOT })]).process(readFileSync(entry, "utf8"), { from: entry });
  return scopeToApp(css.css);
}

/**
 * The plugin's app.css: the Tailwind sheet, then the CSS esbuild emitted for
 * the CSS modules in the bundle (Marlo's face, src/components/chatbot), both
 * scoped. esbuild writes the module CSS to app.css itself, so it is read before
 * this sheet replaces it (Marlo Stage 2).
 */
export async function appCss(emitted: string): Promise<string> {
  const sheet = await buildCss();
  return emitted.trim() ? `${sheet}\n${await scopeToApp(emitted)}` : sheet;
}

/** "major.minor" of a version, as numbers. */
function minor(version: string): [number, number] | null {
  const m = /^(\d+)\.(\d+)/.exec(version.trim());
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/**
 * Where the plugin header's "WC tested up to" or the readme's "Tested up to"
 * is behind the live release. Empty when both match it to the minor version.
 */
/** The id counsel gives the terms section on pooling results across stores (item 9, S3). */
export const POOLING_CLAUSE_ID = "cross-store-pooling";

/**
 * Why a release may not ship yet: the consent box refers to a pooling clause,
 * so the terms must carry it, with a title and text, before a zip is built.
 */
export function poolingClauseGap(terms: unknown): string | null {
  const sections = (terms as { sections?: unknown } | null)?.sections;
  const found = Array.isArray(sections)
    ? sections.find((s) => (s as { id?: unknown })?.id === POOLING_CLAUSE_ID) as { title?: unknown; paragraphs?: unknown } | undefined
    : undefined;
  const ok = !!found && typeof found.title === "string" && found.title.trim() !== ""
    && Array.isArray(found.paragraphs) && found.paragraphs.some((p) => typeof p === "string" && p.trim() !== "");
  return ok ? null : `the terms (messages/en/terms.json) have no pooling clause with id "${POOLING_CLAUSE_ID}", which the consent box refers to`;
}

export function testedUpToGaps(header: string, readme: string, live: { wc: string; wp: string }): string[] {
  const gaps: string[] = [];
  const check = (label: string, name: string, found: string | undefined, latest: string) => {
    const have = found ? minor(found) : null;
    const want = minor(latest);
    if (!have || !want || have[0] < want[0] || (have[0] === want[0] && have[1] < want[1])) {
      gaps.push(`${label} is ${found ?? "missing"}, but ${name} ${latest} is out`);
    }
  };
  check("WC tested up to", "WooCommerce", /^ \* WC tested up to:\s+(\S+)/m.exec(header)?.[1], live.wc);
  check("Tested up to", "WordPress", /^Tested up to:\s+(\S+)/m.exec(readme)?.[1], live.wp);
  return gaps;
}

/** The live WooCommerce and WordPress versions, from api.wordpress.org. */
async function liveVersions(): Promise<{ wc: string; wp: string }> {
  const wc = await fetch("https://api.wordpress.org/plugins/info/1.2/?action=plugin_information&slug=woocommerce").then((r) => r.json());
  const wp = await fetch("https://api.wordpress.org/core/version-check/1.7/").then((r) => r.json());
  return { wc: String(wc.version), wp: String(wp.offers[0].current) };
}

async function main() {
  mkdirSync(ASSETS, { recursive: true });
  // A stale sheet from an earlier build must never pass as this bundle's module CSS.
  rmSync(join(ASSETS, "app.css"), { force: true });
  const { metafile } = await build(bundleOptions(join(ASSETS, "app.js")));

  rmSync(SOURCE, { recursive: true, force: true });
  const readable = (path: string) => {
    try {
      return readFileSync(join(ROOT, path), "utf8");
    } catch {
      return null;
    }
  };
  const shipped = withTypeImports(sourceFilesFrom(metafile.inputs), readable);
  const engine = engineFilesIn([...Object.keys(metafile.inputs), ...shipped]);
  if (engine.length) throw new Error(`the plugin would ship the Decide engine: ${engine.join(", ")}`);
  const server = privateFilesIn([...Object.keys(metafile.inputs), ...shipped]);
  if (server.length) throw new Error(`the plugin would ship our server code: ${server.join(", ")}`);
  for (const path of shipped) {
    mkdirSync(dirname(join(SOURCE, path)), { recursive: true });
    copyFileSync(join(ROOT, path), join(SOURCE, path));
  }
  for (const path of ["scripts/woo/build-plugin.ts", "scripts/woo/scope-css.ts", ...CSS_SOURCES]) {
    mkdirSync(dirname(join(SOURCE, path)), { recursive: true });
    copyFileSync(join(ROOT, path), join(SOURCE, path));
  }
  writeFileSync(join(SOURCE, "README.txt"), sourceReadme(dependencyVersions(metafile.inputs)));

  const emitted = (() => {
    try {
      return readFileSync(join(ASSETS, "app.css"), "utf8");
    } catch {
      return "";
    }
  })();
  writeFileSync(join(ASSETS, "app.css"), await appCss(emitted));
  copyFileSync(join(ROOT, "public/brand/wordmark.svg"), join(ASSETS, "wordmark.svg"));
  mkdirSync(join(ASSETS, "fonts"), { recursive: true });
  for (const [from, name] of FONT_FILES) copyFileSync(from, join(ASSETS, "fonts", name));
  mkdirSync(join(ASSETS, "marlo"), { recursive: true });
  for (const [from, name] of MARLO_FILES) copyFileSync(from, join(ASSETS, "marlo", name));

  if (process.argv.includes("--zip")) {
    // A zip is a release: it must be tested up to the live versions (fix plan 2026-11-15).
    const plugin = join(ROOT, "integrations/woocommerce/representments");
    const gaps = testedUpToGaps(readFileSync(join(plugin, "representments.php"), "utf8"), readFileSync(join(plugin, "readme.txt"), "utf8"), await liveVersions());
    if (gaps.length) throw new Error(`not zipped: ${gaps.join("; ")}. Run the plugin on the new release, then raise the header.`);
    const pooling = poolingClauseGap(JSON.parse(readFileSync(join(ROOT, "messages/en/terms.json"), "utf8")));
    if (pooling) throw new Error(`not zipped: ${pooling}. Counsel's clause must be in the terms, and TERMS_VERSION moved, before a release.`);
    execFileSync("zip", ["-qr", "representments.zip", "representments", "-x", "*.DS_Store"], { cwd: join(ROOT, "integrations/woocommerce") });
  }
}

if (process.argv[1]?.endsWith("build-plugin.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
