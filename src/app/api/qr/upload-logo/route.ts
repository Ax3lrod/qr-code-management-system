import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { errorResponse, successResponse } from '../../../../lib/apiResponse';
import { uploadLogoToCloudinary } from '../../../../lib/cloudinary';

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * POST /api/qr/upload-logo
 * Accepts multipart/form-data with a "logo" file field.
 * Normalizes the image to PNG via sharp, then uploads to Cloudinary.
 * Returns the Cloudinary secure URL to use as logoUrl in /api/qr/generate.
 */
export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') ?? '';
    if (!contentType.includes('multipart/form-data')) {
      return errorResponse('Content-Type must be multipart/form-data', 'INVALID_CONTENT_TYPE', 400);
    }

    const formData = await req.formData();
    const file = formData.get('logo');

    if (!file || !(file instanceof File)) {
      return errorResponse(
        'No logo file provided. Send the image under the field name "logo".',
        'MISSING_FILE',
        400
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return errorResponse(
        `Unsupported file type "${file.type}". Accepted: png, jpeg, webp, gif, svg.`,
        'INVALID_FILE_TYPE',
        400
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return errorResponse(
        `File too large (${(file.size / 1024 / 1024).toFixed(2)} MB). Maximum: 5 MB.`,
        'FILE_TOO_LARGE',
        400
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);

    // Normalize to PNG (strips metadata, ensures consistent format)
    const pngBuffer = file.type === 'image/svg+xml'
      ? rawBuffer  // SVG: pass as-is, Cloudinary handles SVG natively
      : await sharp(rawBuffer).png().toBuffer();

    // Generate a unique filename for the public_id
    const timestamp   = Date.now();
    const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const filename    = `${timestamp}_${randomSuffix}`;

    const logoUrl = await uploadLogoToCloudinary(pngBuffer, filename);

    return successResponse({ logoUrl }, 201);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Logo upload failed';
    console.error('Logo upload error:', error);
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
