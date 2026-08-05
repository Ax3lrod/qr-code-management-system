import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '../../../../db';
import { generateUniqueCode, generateQRImageBuffer } from '../../../../services/qrGenerator';
import { uploadBufferToCloudinary } from '../../../../lib/cloudinary';
import { errorResponse } from '../../../../lib/apiResponse';

const generateSchema = z.object({
  originalUrl: z.string().url('Must be a valid URL').max(2048, 'URL exceeds 2048 character limit'),
  label: z.string().optional(),
  dotShape: z.enum(['square', 'dots', 'rounded', 'classy', 'classy-rounded', 'extra-rounded']).default('square'),
  eyeOuterShape: z.enum(['square', 'rounded']).default('square'),
  eyeInnerShape: z.enum(['square', 'dot', 'rounded']).default('square'),
  fgColor: z.string().regex(/^#[0-9A-Fa-f]{6,8}$/, 'Must be a valid hex color e.g. #000000').default('#000000'),
  bgColor: z.string().regex(/^#[0-9A-Fa-f]{6,8}$/, 'Must be a valid hex color e.g. #ffffff').default('#ffffff'),
  overallShape: z.enum(['square', 'circle', 'rounded-rectangle']).default('square'),
  errorCorrection: z.enum(['L', 'M', 'Q', 'H']).default('H'),
  logoUrl: z.string().url().optional().nullable(),
  sizePixels: z.number().min(200, 'Minimum size is 200px').max(2000, 'Maximum size is 2000px').default(512),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = generateSchema.safeParse(body);

    if (!result.success) {
      return errorResponse('Invalid input', 'VALIDATION_ERROR', 400, result.error.flatten().fieldErrors);
    }

    const config = result.data;

    // Step 1: Generate the QUC (spec Section 3.2.1 — retry up to 5 times)
    const uniqueCode = await generateUniqueCode();
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
    const trackingUrl = `${baseUrl}/verify/${uniqueCode}`;

    // Step 2: Build a temporary record to generate the image
    // (uniqueCode is needed because it's embedded in the tracking URL which is encoded in the QR)
    const tempRecord = {
      ...config,
      uniqueCode,
      trackingUrl,
      imageStoragePath: '', // filled in after upload
      scanCount: 0,
      scanLogs: [],
      isActive: true,
      createdBy: 'test-user' as const,
      logoUrl: config.logoUrl ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Step 3: Render the QR image to a PNG buffer
    const imageBuffer = await generateQRImageBuffer(tempRecord);

    // Step 4: Upload to Cloudinary — use uniqueCode as the deterministic public_id
    // so re-generation (if needed) simply overwrites the old asset.
    const cloudinaryUrl = await uploadBufferToCloudinary(imageBuffer, 'talentyug-qr-generator/qr-codes', uniqueCode);

    // Step 5: Persist the full record to MongoDB
    const record = await db.createQR({
      ...tempRecord,
      imageStoragePath: cloudinaryUrl,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          uniqueCode: record.uniqueCode,
          trackingUrl: record.trackingUrl,
          imageStoragePath: record.imageStoragePath, // Cloudinary CDN URL
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to generate QR';
    console.error('QR Generate Error:', error);
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
