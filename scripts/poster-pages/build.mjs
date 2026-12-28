import { mkdir, mkdtemp, readFile, readdir, writeFile, copyFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import pg from "pg";
import sharp from "sharp";

// Run from this checkout: node --env-file=.env scripts/poster-pages/build.mjs <shared-design-id>
// Build and review the generated files before deploying. Only deploy out/poster-pages/site.
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const out = join(root, "out", "poster-pages");
await mkdir(out, { recursive: true });
const site = await mkdtemp(join(out, "release-"));
const cssPath = join(site, "..", "theme-" + site.split(/[\\/]/).at(-1) + ".css");
const [id, owner, revision] = process.argv.slice(2);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
if (owner && (!uuid.test(owner) || !/^\d+$/.test(revision ?? ""))) throw new Error("Supply the saved revision.");
if (!uuid.test(id ?? "")) throw new Error("Supply one explicitly selected shared design ID.");
if (!process.env.DATABASE_URL) throw new Error("Local DATABASE_URL is required.");
const endpoint = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname)) throw new Error("Only export from the local poster database.");
const pool = new pg.Pool({connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000});
const raster = /^(image\/png|image\/jpeg|image\/gif|image\/webp)$/;
const asset = /^\/api\/uploads\/([A-Za-z0-9_-]{8,64})$/;
const inline = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/=]+)$/;
const cache = new Map();

async function reencode(data) {
  // Do not publish original file metadata (EXIF, GPS, or upload filenames).
  const image = sharp(data, { animated: true, limitInputPixels: 40_000_000 });
  const info = await image.metadata();
  if (!["png", "jpeg", "gif", "webp"].includes(info.format)) throw new Error("Unsupported poster asset.");
  const output = info.pages > 1
    ? await image.webp({ lossless: true }).toBuffer()
    : await image.autoOrient().png().toBuffer();
  return "data:image/" + (info.pages > 1 ? "webp" : "png") + ";base64," + output.toString("base64");
}

async function convert(value, key) {
  if (typeof value === "string") {
    if (key === "fontFamily" && value === "IRANSansX FaNum") return "Vazirmatn";
    if (key !== "src") return value;
    if (!cache.has(value)) {
      const match = asset.exec(value);
      const embedded = inline.exec(value);
      if (match) {
        const { rows } = await pool.query(owner
          ? "select mime, data from uploads where id = $1 and owner_id = $2"
          : "select mime, data from uploads where id = $1", owner ? [match[1], owner] : [match[1]]);
        if (rows.length !== 1 || !raster.test(rows[0].mime)) throw new Error("A poster image is missing or unsupported.");
        cache.set(value, await reencode(rows[0].data));
      } else if (embedded) {
        cache.set(value, await reencode(Buffer.from(embedded[2], "base64")));
      } else {
        throw new Error("The poster references a nonportable image.");
      }
    }
    return cache.get(value);
  }
  if (Array.isArray(value)) return Promise.all(value.map((item) => convert(item)));
  if (value && typeof value === "object") {
    // Drop unused editor notes and owner data from the published document.
    const entries = Object.entries(value).filter(([name]) => !["notes", "ownerId", "workspaceId", "shareToken", "share_token"].includes(name));
    const result = {};
    for (const [name, entry] of entries) {
      if (!["__proto__", "prototype", "constructor"].includes(name)) result[name] = await convert(entry, name);
    }
    return result;
  }
  return value;
}

let poster;
try {
  const { rows } = await pool.query(owner
    ? "select title, doc, revision from designs where id = $1 and owner_id = $2 and workspace_id is null and deleted_at is null"
    : "select title, doc, revision from designs where id = $1 and share_token is not null and deleted_at is null", owner ? [id, owner] : [id]);
  if (rows.length !== 1) throw new Error("The selected poster is not available for publication.");
  if (owner && Number(rows[0].revision) !== Number(revision)) throw new Error("Revision mismatch.");
  const { title, doc } = rows[0];
  const { version, width, height, pages, posterFields, posterLayout, storyPoster } = doc;
  poster = { title, doc: await convert({version,width,height,pages,posterFields,posterLayout:owner ? posterLayout : "responsive",storyPoster}) };
} finally {
  await pool.end();
}

await mkdir(out, { recursive: true });
const app = join(root, "app");
const original = await readFile(join(app, "globals.css"), "utf8");
const css = original.replace(/@font-face\s*\{[^}]*IRANSansX FaNum[^}]*\}/g, "").replaceAll("IRANSansX FaNum", "Vazirmatn");
const scanner = new Scanner({sources:[
  {base:join(root,"components"),pattern:"**/*.{tsx,ts}",negated:false},
  {base:here,pattern:"*.{tsx,html}",negated:false},
]});
const theme = await compile(css, {base:app, onDependency() {}});
await writeFile(cssPath, theme.build(scanner.scan()));
await build({
  configFile:false, root:here, base:"./",
  resolve:{alias:{"@":root,"next/link":join(here,"link.tsx"),"poster-theme.css":cssPath}},
  build:{outDir:site, emptyOutDir:false, sourcemap:false},
});
if (poster.doc.storyPoster) {
  const index = join(site, "index.html");
  const html = await readFile(index, "utf8");
  const oldPlaceholder = /<div id="poster-root">\s*<p role="status">[^<]*<\/p>\s*<\/div>/;
  if (!oldPlaceholder.test(html)) throw new Error("Missing story loader slot.");
  const [template, logo] = await Promise.all([
    readFile(join(here, "story-loader.html"), "utf8"),
    readFile(join(here, "story-loader-logo.webp")),
  ]);
  const loader = template.replace("__STORY_LOADER_IMAGE__", "data:image/webp;base64," + logo.toString("base64"));
  await writeFile(index, html.replace(oldPlaceholder, () => loader + '\n    <div id="poster-root"></div>'));
}
await writeFile(join(site,".nojekyll"),"");
await writeFile(join(site,"poster.json"),JSON.stringify(poster));
const notices = join(site, "licenses");
await mkdir(notices,{recursive:true});
await copyFile(join(root,"LICENSE"),join(notices,"PosterMaker.txt"));
for (const name of await readdir(join(root,"node_modules","@fontsource"))) {
  await copyFile(join(root,"node_modules","@fontsource",name,"LICENSE"),join(notices,name+".txt"));
}
for (const [pkg, license] of [["react","LICENSE"],["react-dom","LICENSE"],["fabric","LICENSE"],["zod","LICENSE"],["lucide-react","LICENSE"],["tailwindcss","LICENSE"]]) {
  const path = join(root,"node_modules",pkg,license);
  await copyFile(path,join(notices,pkg+".txt")).catch(async (err) => {
    if (err.code !== "ENOENT") throw err;
    const directory = dirname(path);
    const file = (await readdir(directory)).find((candidate) => /^license(?:\.md|\.txt)?$/i.test(candidate));
    if (!file) throw new Error("Missing license for " + pkg);
    await copyFile(join(directory,file),join(notices,pkg+".txt"));
  });
}
await writeFile(join(out, "release-path.txt"), site);
console.log("PAGES_SITE=" + site);
console.log("Prepared " + poster.doc.pages.length + " pages with " + cache.size + " embedded images and " + (poster.doc.posterFields?.length ?? 0) + " variables.");
