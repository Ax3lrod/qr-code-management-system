import { customAlphabet } from "nanoid";
import QRCode from "qrcode";
import sharp, { OverlayOptions } from "sharp";
import { QRRecord } from "../types";
import { db } from "../db";
import fs from "fs";
import path from "path";

const nanoid = customAlphabet("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", 12);

export async function generateUniqueCode(): Promise<string> {
  // Retry up to 5 times on collision, then throw — spec Section 3.2.1
  for (let i = 0; i < 5; i++) {
    const code = nanoid();
    const existing = await db.getQRByCode(code);
    if (!existing) return code;
  }
  throw new Error(
    "Failed to generate a unique QUC after 5 retries. Please try again.",
  );
}

/** Returns true if the cell [r,c] belongs to one of the three finder pattern regions */
function isFinderPattern(r: number, c: number, size: number): boolean {
  if (r < 7 && c < 7) return true; // top-left
  if (r < 7 && c >= size - 7) return true; // top-right
  if (r >= size - 7 && c < 7) return true; // bottom-left
  return false;
}

/** Returns the top-left corner of the finder pattern containing cell [r,c], or null */
function finderOrigin(
  r: number,
  c: number,
  size: number,
): [number, number] | null {
  if (r < 7 && c < 7) return [0, 0];
  if (r < 7 && c >= size - 7) return [0, size - 7];
  if (r >= size - 7 && c < 7) return [size - 7, 0];
  return null;
}

/**
 * Builds the SVG string for a QR code.
 * This is the core renderer — it reads the raw QR module matrix and draws each element
 * as an SVG shape, applying the user's chosen dot/eye shapes and colors.
 * The viewBox has extra padding to ensure the chosen overall shape mask never clips data modules.
 */
export function generateQRSVG(record: QRRecord, logoBase64?: string): string {
  const sizePixels = record.sizePixels || 512;

  const qr = QRCode.create(record.trackingUrl, {
    errorCorrectionLevel: record.errorCorrection,
  });
  const size = qr.modules.size;
  const data = qr.modules.data;

  // Quiet-zone padding (in QR modules).
  // Keep the non-square variants close to the square variant in visual scale. The
  // previous circle value (22% per side) made the QR occupy only ~69% of the
  // output width. It also pushed the finder patterns toward the mask edge, making
  // the eyes/corners look clipped or disappear at preview size.
  // Standard quiet zone = 4 modules; we never go below that.
  let pad = 4;
  if (record.overallShape === "circle") {
    pad = Math.max(4, Math.ceil(size * 0.12));
    const minPad = (size / 2) * (Math.SQRT2 - 1);
    pad = Math.max(4, Math.ceil(minPad) + 1);
  } else if (record.overallShape === "rounded-rectangle") {
    pad = Math.max(4, Math.ceil(size * 0.05));
  }
  const viewBoxSize = size + pad * 2;
  const offset = -pad;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${offset} ${offset} ${viewBoxSize} ${viewBoxSize}" width="${sizePixels}" height="${sizePixels}">`;

  let clipId = "";
  if (record.overallShape === "circle") {
    clipId = "shape-clip";
    const cx = viewBoxSize / 2 + offset;
    const cy = viewBoxSize / 2 + offset;
    const r = viewBoxSize / 2;
    svg += `<defs><clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath></defs>`;
  } else if (record.overallShape === "rounded-rectangle") {
    clipId = "shape-clip";
    const r = viewBoxSize * 0.1;
    svg += `<defs><clipPath id="${clipId}"><rect x="${offset}" y="${offset}" width="${viewBoxSize}" height="${viewBoxSize}" rx="${r}" ry="${r}" /></clipPath></defs>`;
  }

  svg += `<g${clipId ? ` clip-path="url(#${clipId})"` : ""}>`;

  // Background fill (skip if transparent — 8-char hex with alpha 00)
  const isTransparent =
    record.bgColor.length > 7 &&
    record.bgColor.slice(-2).toLowerCase() === "00";
  if (!isTransparent) {
    svg += `<rect x="${offset}" y="${offset}" width="${viewBoxSize}" height="${viewBoxSize}" fill="${record.bgColor}" />`;
  }

  svg += `<g fill="${record.fgColor}" color="${record.fgColor}">`;

  // Track which finder origins we have already drawn to avoid duplicates
  const drawnFinders = new Set<string>();

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (isFinderPattern(row, col, size)) {
        const origin = finderOrigin(row, col, size)!;
        const key = `${origin[0]},${origin[1]}`;
        if (!drawnFinders.has(key)) {
          drawnFinders.add(key);
          const [fr, fc] = origin;
          // Outer eye border (7x7 square, 1 module thick)
          const outerRx = record.eyeOuterShape === "rounded" ? "1.5" : "0";
          svg += `<rect x="${fc + 0.5}" y="${fr + 0.5}" width="6" height="6" stroke="currentColor" stroke-width="1" fill="none" rx="${outerRx}" />`;
          // Inner eye dot (3x3 at offset 2,2 from origin)
          if (record.eyeInnerShape === "dot") {
            svg += `<circle cx="${fc + 3.5}" cy="${fr + 3.5}" r="1.5" fill="currentColor" />`;
          } else if (record.eyeInnerShape === "rounded") {
            svg += `<rect x="${fc + 2}" y="${fr + 2}" width="3" height="3" rx="1" fill="currentColor" />`;
          } else {
            svg += `<rect x="${fc + 2}" y="${fr + 2}" width="3" height="3" fill="currentColor" />`;
          }
        }
      } else if (data[row * size + col]) {
        // Data module — apply chosen dot shape
        switch (record.dotShape) {
          case "dots":
            svg += `<circle cx="${col + 0.5}" cy="${row + 0.5}" r="0.45" fill="currentColor" />`;
            break;
          case "rounded":
          case "classy":
          case "classy-rounded":
            svg += `<rect x="${col + 0.05}" y="${row + 0.05}" width="0.9" height="0.9" rx="0.25" fill="currentColor" />`;
            break;
          case "extra-rounded":
            svg += `<rect x="${col + 0.05}" y="${row + 0.05}" width="0.9" height="0.9" rx="0.45" fill="currentColor" />`;
            break;
          default: // square
            svg += `<rect x="${col}" y="${row}" width="1" height="1" fill="currentColor" />`;
        }
      }
    }
  }

  svg += `</g>`;

  if (logoBase64) {
    const logoW = viewBoxSize * 0.25;
    const center = viewBoxSize / 2 + offset;
    const lx = center - logoW / 2;
    const ly = center - logoW / 2;
    // Embed as PNG assuming base64 is generated from PNG (we will fetch/sharp it as PNG)
    svg += `<image x="${lx}" y="${ly}" width="${logoW}" height="${logoW}" href="data:image/png;base64,${logoBase64}" />`;
  }

  svg += `</g></svg>`;
  return svg;
}

/**
 * Renders the QR SVG to a PNG buffer via sharp, then optionally applies
 * a shape mask (circle or rounded-rectangle) and embeds the logo.
 */
export async function generateQRImageBuffer(record: QRRecord): Promise<Buffer> {
  const sizePixels = record.sizePixels || 512;
  const svg = generateQRSVG(record);

  let image = sharp(Buffer.from(svg));

  const composites: OverlayOptions[] = [];

  // Apply shape mask — this clips the already-padded image so no QR data is lost
  if (record.overallShape === "circle") {
    const circleSvg = Buffer.from(
      `<svg width="${sizePixels}" height="${sizePixels}" viewBox="0 0 ${sizePixels} ${sizePixels}"><circle cx="${sizePixels / 2}" cy="${sizePixels / 2}" r="${sizePixels / 2}" /></svg>`,
    );
    composites.push({ input: circleSvg, blend: "dest-in" });
  } else if (record.overallShape === "rounded-rectangle") {
    const r = Math.floor(sizePixels * 0.1);
    const rectSvg = Buffer.from(
      `<svg width="${sizePixels}" height="${sizePixels}" viewBox="0 0 ${sizePixels} ${sizePixels}"><rect x="0" y="0" width="${sizePixels}" height="${sizePixels}" rx="${r}" ry="${r}" /></svg>`,
    );
    composites.push({ input: rectSvg, blend: "dest-in" });
  }

  // Optional logo embedding (spec Section 3.1.6)
  if (record.logoUrl) {
    try {
      let logoBuffer: Buffer;
      if (record.logoUrl.startsWith("http")) {
        const resp = await fetch(record.logoUrl);
        if (!resp.ok) throw new Error(`Logo fetch failed: ${resp.status}`);
        logoBuffer = Buffer.from(await resp.arrayBuffer());
      } else {
        // Local path relative to /public — for assessment filesystem storage
        const logoPath = path.join(process.cwd(), "public", record.logoUrl);
        logoBuffer = fs.readFileSync(logoPath);
      }

      // Max logo width = 25% of output size
      const safeLogoWidth = Math.floor(sizePixels * 0.25);
      const logoResized = await sharp(logoBuffer)
        .resize(safeLogoWidth, safeLogoWidth, { fit: "inside" })
        .toBuffer();

      composites.push({ input: logoResized, gravity: "center" });
    } catch (err) {
      // Graceful fallback: generate QR without logo rather than failing the request
      console.error("Logo embedding failed, generating without logo:", err);
    }
  }

  if (composites.length > 0) {
    image = image.composite(composites);
  }

  return image.png().toBuffer();
}
