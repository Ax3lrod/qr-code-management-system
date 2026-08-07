import { NextResponse } from 'next/server';
import { db } from '../../../../../db';
import { generateQRImageBuffer, generateQRSVG } from '../../../../../services/qrGenerator';
import { errorResponse } from '../../../../../lib/apiResponse';

/**
 * GET /api/qr/:uniqueCode/image
 * Returns the QR code as PNG (default) or SVG (?format=svg).
 *
 * Strategy:
 *  - If the record has a Cloudinary imageStoragePath URL → redirect to CDN (fastest).
 *  - Otherwise generate on-the-fly (fallback for old records or test env).
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ uniqueCode: string }> }
) {
  try {
    const { uniqueCode } = await params;
    const { searchParams } = new URL(req.url);
    const format = searchParams.get('format') === 'svg' ? 'svg' : 'png';

    const record = await db.getQRByCode(uniqueCode);
    if (!record) {
      return new NextResponse('QR code not found', { status: 404 });
    }

    // SVG export: always generate fresh (SVG is tiny; no benefit in CDN storing it)
    if (format === 'svg') {
      let logoBase64: string | undefined = undefined;
      if (record.logoUrl) {
        try {
          let logoBuffer: Buffer;
          if (record.logoUrl.startsWith("http")) {
            const resp = await fetch(record.logoUrl);
            if (!resp.ok) throw new Error("Logo fetch failed");
            logoBuffer = Buffer.from(await resp.arrayBuffer());
          } else {
            const path = require("path");
            const fs = require("fs");
            const logoPath = path.join(process.cwd(), "public", record.logoUrl);
            logoBuffer = fs.readFileSync(logoPath);
          }
          logoBase64 = logoBuffer.toString('base64');
        } catch (e) {
          console.error("Failed to load logo for SVG:", e);
        }
      }
      const svg = generateQRSVG(record, logoBase64);
      return new NextResponse(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, s-maxage=31536000, stale-while-revalidate=86400',
          'Content-Disposition': `inline; filename="${uniqueCode}.svg"`,
        },
      });
    }

    // PNG: if Cloudinary URL is stored, redirect to CDN (zero compute cost)
    const isCloudinaryUrl =
      record.imageStoragePath.startsWith('https://res.cloudinary.com/') ||
      record.imageStoragePath.startsWith('http://res.cloudinary.com/');

    if (isCloudinaryUrl) {
      return NextResponse.redirect(record.imageStoragePath, { status: 302 });
    }

    // Fallback: generate on-the-fly (for records created without Cloudinary)
    const imageBuffer = await generateQRImageBuffer(record);
    return new NextResponse(new Uint8Array(imageBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, s-maxage=31536000, stale-while-revalidate=86400',
        'Content-Disposition': `inline; filename="${uniqueCode}.png"`,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Image generation failed';
    return errorResponse(message, 'IMAGE_GEN_ERROR', 500);
  }
}
