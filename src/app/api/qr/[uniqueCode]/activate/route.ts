import { NextResponse } from 'next/server';
import { db } from '../../../../../db';
import { errorResponse } from '../../../../../lib/apiResponse';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ uniqueCode: string }> }
) {
  try {
    const { uniqueCode } = await params;
    const body = await req.json().catch(() => ({}));
    const isActive = body.isActive ?? true;

    const record = await db.getQRByCode(uniqueCode);
    if (!record) {
      return errorResponse('No QR code found for the given unique code.', 'QR_NOT_FOUND', 404);
    }
    
    if (isActive) {
      await db.activateQR(uniqueCode);
    } else {
      await db.deactivateQR(uniqueCode);
    }
    
    return NextResponse.json({ success: true, message: `QR code ${isActive ? 'activated' : 'deactivated'} successfully.` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
