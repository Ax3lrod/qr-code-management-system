import { NextResponse } from 'next/server';
import { db } from '../../../../db';
import { errorResponse, successResponse } from '../../../../lib/apiResponse';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ uniqueCode: string }> }
) {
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

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ uniqueCode: string }> }
) {
  try {
    const { uniqueCode } = await params;
    const record = await db.getQRByCode(uniqueCode);
    if (!record) {
      return errorResponse('No QR code found for the given unique code.', 'QR_NOT_FOUND', 404);
    }
    await db.deactivateQR(uniqueCode);
    return NextResponse.json({ success: true, message: 'QR code deactivated successfully.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
