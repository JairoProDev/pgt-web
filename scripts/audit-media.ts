#!/usr/bin/env npx tsx
/**
 * Audit (and optionally fix) images/videos against the PGT media bar.
 *
 *   npm run media:audit -- public/images/content/tour/the-classic-salkantay-trek-5d/hero.webp
 *   npm run media:audit -- --role=gallery public/images/content/tour/the-classic-salkantay-trek-5d/gallery
 *   npm run media:fix -- --preset=web public/images/content/tour/foo/hero.webp
 *   npm run media:fix -- --preset=drupal --out=/tmp/ready.jpg ./foto-camara.JPG
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  auditImageMeta,
  auditVideoMeta,
  extensionOf,
  scoreBand,
  type MediaRole,
} from "../src/lib/media-seo-rules";

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".tif", ".tiff"]);
const VIDEO_EXT = new Set([".mp4", ".webm", ".mov", ".m4v"]);

function args() {
  const raw = process.argv.slice(2);
  const role = (raw.find((a) => a.startsWith("--role="))?.split("=")[1] || "hero") as MediaRole;
  const preset = raw.find((a) => a.startsWith("--preset="))?.split("=")[1] || "web";
  const out = raw.find((a) => a.startsWith("--out="))?.split("=")[1];
  const alt = raw.find((a) => a.startsWith("--alt="))?.slice(6);
  const h1 = raw.find((a) => a.startsWith("--h1="))?.slice(5);
  const json = raw.includes("--json");
  const fix = raw.includes("--fix") || raw.includes("media:fix");
  const targets = raw.filter((a) => !a.startsWith("--"));
  return { role, preset, out, alt, h1, json, fix, targets };
}

function walk(target: string): string[] {
  const abs = path.resolve(target);
  if (!fs.existsSync(abs)) return [];
  const st = fs.statSync(abs);
  if (st.isFile()) return [abs];
  return fs
    .readdirSync(abs)
    .flatMap((name) => walk(path.join(abs, name)))
    .filter((file) => IMAGE_EXT.has(path.extname(file).toLowerCase()) || VIDEO_EXT.has(path.extname(file).toLowerCase()));
}

async function auditFile(
  file: string,
  role: MediaRole,
  alt?: string,
  h1?: string,
) {
  const ext = extensionOf(file);
  const bytes = fs.statSync(file).size;
  if (VIDEO_EXT.has(ext)) {
    return {
      file,
      kind: "video" as const,
      ...auditVideoMeta({
        src: file,
        bytes,
        hasPoster: fs.existsSync(file.replace(ext, "-poster.webp")) || fs.existsSync(file.replace(ext, "-poster.jpg")),
        hasCaptions: fs.existsSync(file.replace(ext, ".vtt")),
      }),
    };
  }
  const meta = await sharp(file).metadata();
  const imageRole = (role === "video" ? "hero" : role) as Exclude<MediaRole, "video">;
  return {
    file,
    kind: "image" as const,
    ...auditImageMeta({
      src: file,
      role: imageRole,
      width: meta.width,
      height: meta.height,
      bytes,
      alt,
      h1,
    }),
  };
}

async function fixFile(file: string, preset: string, outPath?: string, role: MediaRole = "hero") {
  const ext = extensionOf(file);
  if (VIDEO_EXT.has(ext)) {
    throw new Error("El video no se recomprime aquí. Usa HandBrake: H.264, 1280×720 o 1920×1080, ≤4 MB, + poster.");
  }
  const image = sharp(file).rotate();
  const maxW = role === "thumb" ? 960 : role === "gallery" ? 1600 : role === "og" ? 1200 : 1920;
  const resized = image.resize({ width: maxW, height: role === "og" ? 630 : undefined, fit: role === "og" ? "cover" : "inside", withoutEnlargement: true });
  const dest =
    outPath ||
    (preset === "drupal"
      ? file.replace(/\.[a-z0-9]+$/i, ".jpg")
      : file.replace(/\.[a-z0-9]+$/i, ".webp"));
  if (preset === "drupal") {
    await resized.jpeg({ quality: 82, mozjpeg: true, progressive: true }).toFile(dest === file ? `${file}.tmp.jpg` : dest);
    if (dest === file) fs.renameSync(`${file}.tmp.jpg`, dest);
  } else {
    const tmp = dest === file ? `${file}.tmp.webp` : dest;
    await resized.webp({ quality: 82, effort: 5 }).toFile(tmp);
    if (tmp !== dest) fs.renameSync(tmp, dest);
  }
  return dest;
}

function printReport(report: Awaited<ReturnType<typeof auditFile>>) {
  const band = scoreBand(report.score);
  console.log(`\n${path.relative(process.cwd(), report.file)}`);
  console.log(`  ${report.score}/100 · ${band.label} (${report.kind})`);
  for (const check of report.checks) {
    const mark = check.status === "pass" ? "OK  " : check.status === "warn" ? "WARN" : "FAIL";
    console.log(`  ${mark}  ${check.label}: ${check.detail}`);
  }
  if (report.kind === "image" && "suggestedFilename" in report) {
    console.log(`  name → ${report.suggestedFilename}`);
  }
}

async function main() {
  const { role, preset, out, alt, h1, json, fix, targets } = args();
  if (targets.length === 0) {
    console.error("Uso: npm run media:audit -- [--role=hero] [--alt=...] [--h1=...] <archivo|carpeta>");
    console.error("     npm run media:fix -- [--preset=web|drupal] [--out=file] <archivo>");
    process.exit(1);
  }

  const files = targets.flatMap(walk);
  if (files.length === 0) {
    console.error("No hay imágenes/videos en", targets.join(", "));
    process.exit(1);
  }

  if (fix) {
    if (files.length !== 1 && out) {
      console.error("--out solo con un archivo");
      process.exit(1);
    }
    for (const file of files) {
      const dest = await fixFile(file, preset, files.length === 1 ? out : undefined, role);
      console.log(`fix ${path.basename(file)} → ${dest}`);
      printReport(await auditFile(dest, role, alt, h1));
    }
    return;
  }

  const reports = [];
  for (const file of files) {
    reports.push(await auditFile(file, role, alt, h1));
  }
  if (json) {
    console.log(JSON.stringify(reports, null, 2));
    return;
  }
  for (const report of reports) printReport(report);
  const avg = Math.round(reports.reduce((s, r) => s + r.score, 0) / reports.length);
  console.log(`\n${reports.length} archivo(s) · media ${avg}/100`);
  if (reports.some((r) => r.score < 60)) process.exitCode = 2;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
