import { NextResponse } from 'next/server';
import { db } from '../../../../../db';
import { errorResponse } from '../../../../../lib/apiResponse';

export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ uniqueCode: string }> }
) {
  try {
    const { uniqueCode } = await params;
    const record = await db.getQRByCode(uniqueCode);
    if (!record) {
      return errorResponse('No QR code found for the given unique code.', 'QR_NOT_FOUND', 404);
    }
    await db.activateQR(uniqueCode);
    return NextResponse.json({ success: true, message: 'QR code activated successfully.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
