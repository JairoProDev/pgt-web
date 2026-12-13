"use client";

import { useEffect, useMemo, useState } from "react";
import { useField, useAllFormFields } from "@payloadcms/ui";
import {
  auditImageMeta,
  scoreBand,
  suggestAlt,
  suggestFilename,
  type CheckStatus,
} from "@/lib/media-seo-rules";

const STATUS_COLOR: Record<CheckStatus, string> = {
  pass: "#15803d",
  warn: "#b45309",
  fail: "#b91c1c",
};

/**
 * Preview + PGT media bar (SEO / GEO / LCP). Same algorithm as `npm run media:audit`.
 */
export default function ImageUrlPreview({ path = "heroImage" }: { path?: string }) {
  const { value } = useField<string>({ path });
  const src = typeof value === "string" ? value.trim() : "";
  const [fields] = useAllFormFields();
  const slug = String(fields.slug?.value ?? "");
  const h1 = String(fields.h1?.value ?? fields.title?.value ?? "");
  const alt = String(fields.heroImageAlt?.value ?? "");

  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [bytes, setBytes] = useState<number | undefined>();

  useEffect(() => {
    setNatural(null);
    setBytes(undefined);
    if (!src) return;
    const img = new window.Image();
    img.onload = () => setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = src;
    if (src.startsWith("/")) {
      fetch(src, { method: "HEAD" })
        .then((res) => {
          const len = res.headers.get("content-length");
          if (len) setBytes(Number(len));
        })
        .catch(() => undefined);
    }
  }, [src]);

  const report = useMemo(() => {
    if (!src) return null;
    return auditImageMeta({
      src,
      role: "hero",
      width: natural?.w,
      height: natural?.h,
      bytes,
      alt,
      h1,
    });
  }, [src, natural, bytes, alt, h1]);

  if (!src) return null;

  const band = report ? scoreBand(report.score) : null;
  const suggestedAlt = suggestAlt({ h1: h1 || slug, slug, place: "Cusco, Peru", role: "hero" });
  const suggestedName = suggestFilename(slug || "tour", "hero");

  return (
    <div style={{ marginTop: "0.5rem" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        style={{
          display: "block",
          maxHeight: 160,
          maxWidth: "100%",
          objectFit: "cover",
          borderRadius: 8,
          border: "1px solid #e7e5e4",
        }}
      />
      {report && band ? (
        <div
          style={{
            marginTop: "0.65rem",
            padding: "0.75rem 0.85rem",
            borderRadius: 8,
            border: "1px solid #e7e5e4",
            background: "#fafaf9",
            fontSize: "0.8rem",
            lineHeight: 1.45,
          }}
        >
          <div style={{ fontWeight: 700, color: STATUS_COLOR[band.tone], marginBottom: 6 }}>
            Media SEO {report.score}/100 · {band.label}
          </div>
          <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
            {report.checks.map((check) => (
              <li key={check.id} style={{ color: STATUS_COLOR[check.status], marginBottom: 4 }}>
                <strong>{check.label}:</strong> {check.detail}
              </li>
            ))}
          </ul>
          <p style={{ margin: "0.6rem 0 0", color: "#44403c" }}>
            Nombre sugerido: <code>{suggestedName}</code>
            <br />
            ALT sugerido: {suggestedAlt}
          </p>
        </div>
      ) : null}
    </div>
  );
}
