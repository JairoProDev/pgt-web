/**
 * Media quality bar for PGT — images + video.
 * Pure rules: CMS, CLI and docs share the same algorithm.
 */

export type MediaRole =
  | "hero"
  | "gallery"
  | "og"
  | "thumb"
  | "logo"
  | "social-feed"
  | "social-story"
  | "poster"
  | "video";

export type CheckStatus = "pass" | "warn" | "fail";

export type MediaCheck = {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  weight: number;
};

export type RoleSpec = {
  label: string;
  minWidth: number;
  minHeight: number;
  maxWidth: number;
  maxBytes: number;
  warnBytes: number;
  ratioMin: number;
  ratioMax: number;
  extensions: string[];
  notes: string;
};

/** Destino web (next.). Drupal Media Library often blocks WebP → use jpeg preset. */
export const ROLE_SPEC: Record<Exclude<MediaRole, "video">, RoleSpec> = {
  hero: {
    label: "Hero / LCP (tour, blog, hub)",
    minWidth: 1600,
    minHeight: 900,
    maxWidth: 2400,
    maxBytes: 380_000,
    warnBytes: 250_000,
    ratioMin: 1.4,
    ratioMax: 2.1,
    extensions: [".webp", ".avif", ".jpg", ".jpeg"],
    notes: "16:9 o 16:10. Una sola foto de destino, no collage ni texto incrustado.",
  },
  gallery: {
    label: "Galería del tour",
    minWidth: 1200,
    minHeight: 800,
    maxWidth: 2000,
    maxBytes: 280_000,
    warnBytes: 180_000,
    ratioMin: 1.2,
    ratioMax: 1.9,
    extensions: [".webp", ".jpg", ".jpeg"],
    notes: "Máximo 6 (hero + 5). Misma historia, sin logos de OTA ni related tours.",
  },
  og: {
    label: "Open Graph / WhatsApp share",
    minWidth: 1200,
    minHeight: 630,
    maxWidth: 1200,
    maxBytes: 300_000,
    warnBytes: 200_000,
    ratioMin: 1.87,
    ratioMax: 1.95,
    extensions: [".jpg", ".jpeg", ".webp"],
    notes: "1200×630. JPG suele compartir mejor que WebP en apps de chat.",
  },
  thumb: {
    label: "Card / listado",
    minWidth: 640,
    minHeight: 400,
    maxWidth: 960,
    maxBytes: 80_000,
    warnBytes: 50_000,
    ratioMin: 1.4,
    ratioMax: 1.8,
    extensions: [".webp", ".avif"],
    notes: "next/image recorta; el archivo fuente no hace falta a 4K.",
  },
  logo: {
    label: "Logo / pago / icono",
    minWidth: 128,
    minHeight: 128,
    maxWidth: 512,
    maxBytes: 40_000,
    warnBytes: 20_000,
    ratioMin: 0.8,
    ratioMax: 3,
    extensions: [".webp", ".svg", ".png"],
    notes: "Fondo transparente. Nunca JPEG con caja blanca.",
  },
  "social-feed": {
    label: "Feed IG/FB/TikTok estático",
    minWidth: 1080,
    minHeight: 1080,
    maxWidth: 1080,
    maxBytes: 500_000,
    warnBytes: 350_000,
    ratioMin: 0.99,
    ratioMax: 1.01,
    extensions: [".jpg", ".jpeg"],
    notes: "1080×1080. No es el hero del sitio: export aparte, con margen de seguridad.",
  },
  "social-story": {
    label: "Story / Reel cover 9:16",
    minWidth: 1080,
    minHeight: 1920,
    maxWidth: 1080,
    maxBytes: 600_000,
    warnBytes: 400_000,
    ratioMin: 0.55,
    ratioMax: 0.58,
    extensions: [".jpg", ".jpeg"],
    notes: "1080×1920. Texto a 10% de los bordes (safe zone).",
  },
  poster: {
    label: "Poster de video (tour)",
    minWidth: 1280,
    minHeight: 720,
    maxWidth: 1920,
    maxBytes: 220_000,
    warnBytes: 150_000,
    ratioMin: 1.7,
    ratioMax: 1.82,
    extensions: [".webp", ".jpg", ".jpeg"],
    notes: "Primer frame nítido. Es el LCP si el video no autoplay.",
  },
};

export const VIDEO_SPEC = {
  extensions: [".mp4", ".webm"],
  maxBytes: 8_000_000,
  warnBytes: 4_000_000,
  minWidth: 1280,
  preferredCodec: "H.264 + AAC (mp4) para Safari; WebM es extra, no único",
  maxSeconds: 45,
  notes: "Muted loop opcional ≤15 s en hero; si hay audio, controles + captions .vtt.",
};

const BAD_NAME = [
  /^img[_-]?\d+/i,
  /^dsc[_-]?\d+/i,
  /^dcim/i,
  /^whatsapp/i,
  /^screenshot/i,
  /^captura/i,
  /^image\d+/i,
  /final[-_]?final/i,
  /copy\b/i,
  /\(\d+\)/,
  /untitled/i,
  /sin[-_]?titulo/i,
];

export function fileStem(input: string): string {
  const base = input.split("?")[0].split("#")[0];
  const name = base.split("/").pop() || "";
  return name;
}

export function extensionOf(input: string): string {
  const name = fileStem(input).toLowerCase();
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot) : "";
}

export function pathHasSlugFolder(src: string): boolean {
  return /\/[a-z0-9]+(?:-[a-z0-9]+){2,}\//.test(src.replace(/\\/g, "/"));
}

export function isGenericRoleStem(filename: string): boolean {
  const stem = fileStem(filename).replace(/\.[a-z0-9]+$/i, "");
  return /^(hero|poster|og|card|thumb|logo)$/.test(stem) || /^\d{2}$/.test(stem);
}

export function isKebabSlugName(filename: string): boolean {
  const stem = fileStem(filename).replace(/\.[a-z0-9]+$/i, "");
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(stem) && stem.length >= 8 && stem.length <= 80;
}

export function filenameLooksCameraDump(filename: string): boolean {
  return BAD_NAME.some((re) => re.test(fileStem(filename)));
}

export function suggestFilename(slug: string, role: MediaRole, hint = ""): string {
  const clean = slug
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const extra = hint
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const ext = role === "og" || role.startsWith("social") ? "jpg" : "webp";
  if (role === "hero") return `${clean}-hero.${ext}`;
  if (role === "poster") return `${clean}-poster.${ext}`;
  if (role === "gallery") return `${clean}-gallery-${extra || "01"}.${ext}`;
  return `${clean}-${role}${extra ? `-${extra}` : ""}.${ext}`;
}

export function suggestAlt(opts: {
  h1: string;
  slug?: string;
  place?: string;
  role?: MediaRole;
}): string {
  const place = opts.place || "Cusco, Peru";
  const subject = (opts.h1 || opts.slug || "Peru tour").replace(/\s+/g, " ").trim();
  const core = `${subject} — ${place}`;
  const withBrand = `${core} | Peru Grand Travel`;
  if (withBrand.length <= 125) return withBrand;
  if (core.length <= 125) return core;
  return core.slice(0, 122);
}

export function scoreAlt(alt: string, h1?: string): MediaCheck {
  const t = alt.trim();
  if (!t) {
    return {
      id: "alt",
      label: "Texto ALT",
      status: "fail",
      detail: "Vacío. Google Images y accesibilidad lo necesitan. 80–140 caracteres con lugar + sujeto.",
      weight: 18,
    };
  }
  if (/^(image|photo|picture|imagen|foto)\b/i.test(t)) {
    return {
      id: "alt",
      label: "Texto ALT",
      status: "fail",
      detail: "No empieces con «imagen de». Describe la escena.",
      weight: 18,
    };
  }
  if (t.length < 40) {
    return {
      id: "alt",
      label: "Texto ALT",
      status: "warn",
      detail: `Corto (${t.length}). Suma lugar (Cusco, Machu Picchu) y qué se ve.`,
      weight: 18,
    };
  }
  if (t.length > 140) {
    return {
      id: "alt",
      label: "Texto ALT",
      status: "warn",
      detail: `Largo (${t.length}). Recorta a ≤140. El ALT no es un párrafo.`,
      weight: 18,
    };
  }
  if (h1 && t === h1) {
    return {
      id: "alt",
      label: "Texto ALT",
      status: "warn",
      detail: "Igual al H1. Añade el lugar y el sujeto visual (amanecer, tren, terraza).",
      weight: 18,
    };
  }
  return {
    id: "alt",
    label: "Texto ALT",
    status: "pass",
    detail: `${t.length} caracteres. Único y descriptivo.`,
    weight: 18,
  };
}

export function auditImageMeta(input: {
  src: string;
  role: Exclude<MediaRole, "video">;
  width?: number;
  height?: number;
  bytes?: number;
  alt?: string;
  h1?: string;
  titleAttr?: string;
}): { checks: MediaCheck[]; score: number; suggestedFilename: string } {
  const spec = ROLE_SPEC[input.role];
  const ext = extensionOf(input.src);
  const checks: MediaCheck[] = [];

  const extOk = spec.extensions.includes(ext) || ext === "";
  checks.push({
    id: "format",
    label: "Formato",
    status: !ext ? "warn" : extOk ? "pass" : "fail",
    detail: ext
      ? extOk
        ? `${ext} válido para ${spec.label}`
        : `${ext} no. Usa ${spec.extensions.join(", ")}`
      : "Sin extensión clara en la URL",
    weight: 12,
  });

  if (filenameLooksCameraDump(input.src)) {
    checks.push({
      id: "filename",
      label: "Nombre de archivo",
      status: "fail",
      detail: `${fileStem(input.src)} parece dump de cámara/WhatsApp. Google lee el filename.`,
      weight: 14,
    });
  } else if (isGenericRoleStem(input.src) && pathHasSlugFolder(input.src)) {
    checks.push({
      id: "filename",
      label: "Nombre de archivo",
      status: "pass",
      detail: `${fileStem(input.src)} dentro de carpeta con slug (convención PGT)`,
      weight: 14,
    });
  } else if (/\s/.test(fileStem(input.src))) {
    checks.push({
      id: "filename",
      label: "Nombre de archivo",
      status: "fail",
      detail: "Espacios en el nombre. Usa kebab-case: slug-hero.webp",
      weight: 14,
    });
  } else if (!isKebabSlugName(input.src) && ext) {
    checks.push({
      id: "filename",
      label: "Nombre de archivo",
      status: "warn",
      detail: "Mejor kebab-case en minúsculas, 8–80 chars, con el slug del tour.",
      weight: 14,
    });
  } else {
    checks.push({
      id: "filename",
      label: "Nombre de archivo",
      status: "pass",
      detail: fileStem(input.src),
      weight: 14,
    });
  }

  if (input.width && input.height) {
    const ratio = input.width / input.height;
    const sizeOk = input.width >= spec.minWidth && input.height >= spec.minHeight;
    const tooBig = input.width > spec.maxWidth * 1.2;
    checks.push({
      id: "dimensions",
      label: "Tamaño en píxeles",
      status: sizeOk && !tooBig ? "pass" : sizeOk ? "warn" : "fail",
      detail: sizeOk
        ? `${input.width}×${input.height}${tooBig ? " · recorta el lado largo, no aporta LCP" : ""}`
        : `${input.width}×${input.height}. Mínimo ${spec.minWidth}×${spec.minHeight} para ${spec.label}`,
      weight: 16,
    });
    const ratioOk = ratio >= spec.ratioMin && ratio <= spec.ratioMax;
    checks.push({
      id: "ratio",
      label: "Proporción",
      status: ratioOk ? "pass" : "warn",
      detail: `ratio ${ratio.toFixed(2)}. Esperado ${spec.ratioMin.toFixed(2)}–${spec.ratioMax.toFixed(2)}. ${spec.notes}`,
      weight: 8,
    });
  } else {
    checks.push({
      id: "dimensions",
      label: "Tamaño en píxeles",
      status: "warn",
      detail: "No se pudieron leer. Abre la imagen o corre npm run media:audit",
      weight: 16,
    });
  }

  if (typeof input.bytes === "number") {
    const ok = input.bytes <= spec.maxBytes;
    const tight = input.bytes <= spec.warnBytes;
    checks.push({
      id: "weight",
      label: "Peso",
      status: ok ? (tight ? "pass" : "warn") : "fail",
      detail: `${Math.round(input.bytes / 1024)} KB · techo ${Math.round(spec.maxBytes / 1024)} KB (${spec.label})`,
      weight: 16,
    });
  }

  checks.push(scoreAlt(input.alt || "", input.h1));

  if (input.titleAttr && input.titleAttr.length > 120) {
    checks.push({
      id: "title",
      label: "Title de media (Drupal/WP)",
      status: "warn",
      detail: "Title HTML ≤120. No dupliques el ALT.",
      weight: 6,
    });
  }

  const total = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => {
    if (c.status === "pass") return s + c.weight;
    if (c.status === "warn") return s + c.weight * 0.45;
    return s;
  }, 0);
  const score = total ? Math.round((earned / total) * 100) : 0;

  return {
    checks,
    score,
    suggestedFilename: suggestFilename(input.h1 || "tour", input.role),
  };
}

export function scoreBand(score: number): { label: string; tone: CheckStatus } {
  if (score >= 85) return { label: "Lista para publicar", tone: "pass" };
  if (score >= 60) return { label: "Publicable con correcciones", tone: "warn" };
  return { label: "No subir así", tone: "fail" };
}

export function auditVideoMeta(input: {
  src: string;
  bytes?: number;
  seconds?: number;
  hasPoster: boolean;
  hasCaptions: boolean;
  autoplayWithSound?: boolean;
}): { checks: MediaCheck[]; score: number } {
  const ext = extensionOf(input.src);
  const checks: MediaCheck[] = [];
  checks.push({
    id: "v-format",
    label: "Contenedor",
    status: VIDEO_SPEC.extensions.includes(ext) ? "pass" : "fail",
    detail: ext ? `${ext} · ${VIDEO_SPEC.preferredCodec}` : "Falta extensión .mp4",
    weight: 14,
  });
  if (typeof input.bytes === "number") {
    checks.push({
      id: "v-weight",
      label: "Peso del video",
      status:
        input.bytes <= VIDEO_SPEC.warnBytes
          ? "pass"
          : input.bytes <= VIDEO_SPEC.maxBytes
            ? "warn"
            : "fail",
      detail: `${(input.bytes / 1_000_000).toFixed(1)} MB · techo ${VIDEO_SPEC.maxBytes / 1_000_000} MB (hero de tour)`,
      weight: 18,
    });
  }
  if (typeof input.seconds === "number") {
    checks.push({
      id: "v-length",
      label: "Duración",
      status: input.seconds <= VIDEO_SPEC.maxSeconds ? "pass" : "warn",
      detail: `${input.seconds}s · loop de hero ≤15s; pieza de itinerario ≤${VIDEO_SPEC.maxSeconds}s`,
      weight: 10,
    });
  }
  checks.push({
    id: "v-poster",
    label: "Poster",
    status: input.hasPoster ? "pass" : "fail",
    detail: input.hasPoster
      ? "Hay frame estático (LCP no espera al mp4)"
      : "Sin poster el LCP es el video. Obliga un JPG/WebP 1280×720+",
    weight: 20,
  });
  checks.push({
    id: "v-captions",
    label: "Subtítulos",
    status: input.hasCaptions ? "pass" : "warn",
    detail: input.hasCaptions ? "VTT presente" : "Añade captions en-US (y es/pt si el mercado lo pide)",
    weight: 12,
  });
  checks.push({
    id: "v-autoplay",
    label: "Autoplay",
    status: input.autoplayWithSound ? "fail" : "pass",
    detail: input.autoplayWithSound
      ? "Autoplay con sonido viola UX y suele bloquearse"
      : "OK si muted + loop o si hay controles",
    weight: 16,
  });
  const total = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => {
    if (c.status === "pass") return s + c.weight;
    if (c.status === "warn") return s + c.weight * 0.45;
    return s;
  }, 0);
  return { checks, score: total ? Math.round((earned / total) * 100) : 0 };
}
