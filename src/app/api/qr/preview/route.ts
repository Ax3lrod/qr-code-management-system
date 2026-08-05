import { z } from 'zod';
import { generateQRImageBuffer } from '../../../../services/qrGenerator';
import { errorResponse } from '../../../../lib/apiResponse';
import { QRRecord } from '../../../../types';

const previewSchema = z.object({
  dotShape: z.enum(['square', 'dots', 'rounded', 'classy', 'classy-rounded', 'extra-rounded']).default('square'),
  eyeOuterShape: z.enum(['square', 'rounded']).default('square'),
  eyeInnerShape: z.enum(['square', 'dot', 'rounded']).default('square'),
  fgColor: z.string().regex(/^#[0-9A-Fa-f]{6,8}$/).default('#000000'),
  bgColor: z.string().regex(/^#[0-9A-Fa-f]{6,8}$/).default('#ffffff'),
  overallShape: z.enum(['square', 'circle', 'rounded-rectangle']).default('square'),
  errorCorrection: z.enum(['L', 'M', 'Q', 'H']).default('H'),
  logoUrl: z.string().url().optional().nullable(),
  sizePixels: z.number().min(200).max(600).default(400), // cap at 600 for preview speed
});

/**
 * POST /api/qr/preview
 * Renders a QR code preview without saving anything to the database.
 * Returns a base64-encoded PNG string for immediate display in the browser.
 * The URL encoded in the QR is a placeholder so the preview is representative.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = previewSchema.safeParse(body);

    if (!result.success) {
      return errorResponse('Invalid preview config', 'VALIDATION_ERROR', 400, result.error.flatten().fieldErrors);
    }

    const config = result.data;

    // Build a minimal fake record for rendering — not persisted
    const fakeRecord: QRRecord = {
      uniqueCode: 'PREVIEW00000',
      originalUrl: 'https://talentyug.com',
      // Tracking URL is what gets encoded in the QR — use a short placeholder for previews
      trackingUrl: `${process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'}/verify/PREVIEW00000`,
      label: 'Preview',
      ...config,
      logoUrl: config.logoUrl ?? null,
      imageStoragePath: '',
      scanCount: 0,
      scanLogs: [],
      isActive: true,
      createdBy: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const imageBuffer = await generateQRImageBuffer(fakeRecord);
    const base64 = imageBuffer.toString('base64');

    return Response.json({
      success: true,
      data: {
        imageBase64: `data:image/png;base64,${base64}`,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Preview generation failed';
    return errorResponse(message, 'PREVIEW_ERROR', 500);
  }
}
