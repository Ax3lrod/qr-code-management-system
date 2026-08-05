import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '../../../../db';
import { errorResponse, successResponse } from '../../../../lib/apiResponse';

type Params = { params: Promise<{ uniqueCode: string }> };

// ─── GET /api/qr/:uniqueCode ─────────────────────────────────────────────────
export async function GET(_req: Request, { params }: Params) {
  try {
    const { uniqueCode } = await params;
    const record = await db.getQRByCode(uniqueCode);
    if (!record) {
      return errorResponse('No QR code found for the given unique code.', 'QR_NOT_FOUND', 404);
    }
    return successResponse(record);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}

// ─── PATCH /api/qr/:uniqueCode ───────────────────────────────────────────────
const patchSchema = z.object({
  originalUrl:    z.string().url().max(2048).optional(),
  label:          z.string().max(200).optional(),
  dotShape:       z.enum(['square', 'dots', 'rounded', 'classy', 'classy-rounded', 'extra-rounded']).optional(),
  eyeOuterShape:  z.enum(['square', 'rounded']).optional(),
  eyeInnerShape:  z.enum(['square', 'dot', 'rounded']).optional(),
  fgColor:        z.string().regex(/^#[0-9A-Fa-f]{6,8}$/).optional(),
  bgColor:        z.string().regex(/^#[0-9A-Fa-f]{6,8}$/).optional(),
  overallShape:   z.enum(['square', 'circle', 'rounded-rectangle']).optional(),
  errorCorrection:z.enum(['L', 'M', 'Q', 'H']).optional(),
  logoUrl:        z.string().url().nullable().optional(),
  sizePixels:     z.number().min(200).max(2000).optional(),
}).strict(); // disallow extra fields

export async function PATCH(req: Request, { params }: Params) {
  try {
    const { uniqueCode } = await params;
    const body = await req.json();
    const result = patchSchema.safeParse(body);

    if (!result.success) {
      return errorResponse('Invalid fields in update payload.', 'VALIDATION_ERROR', 400, result.error.flatten().fieldErrors);
    }

    if (Object.keys(result.data).length === 0) {
      return errorResponse('No updatable fields provided.', 'EMPTY_UPDATE', 400);
    }

    const existing = await db.getQRByCode(uniqueCode);
    if (!existing) {
      return errorResponse('No QR code found for the given unique code.', 'QR_NOT_FOUND', 404);
    }

    const updated = await db.updateQR(uniqueCode, result.data);
    return successResponse(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}

// ─── DELETE /api/qr/:uniqueCode ──────────────────────────────────────────────
// Hard-deletes the record from the database (permanent).
// To soft-deactivate instead, use POST /api/qr/:uniqueCode/activate with { isActive: false }.
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { uniqueCode } = await params;
    const existing = await db.getQRByCode(uniqueCode);
    if (!existing) {
      return errorResponse('No QR code found for the given unique code.', 'QR_NOT_FOUND', 404);
    }
    await db.deleteQR(uniqueCode);
    return NextResponse.json({ success: true, message: `QR code ${uniqueCode} permanently deleted.` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
