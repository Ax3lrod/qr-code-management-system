import { db } from '../../../../../db';
import { errorResponse, paginatedResponse } from '../../../../../lib/apiResponse';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ uniqueCode: string }> }
) {
  try {
    const { uniqueCode } = await params;
    const { searchParams } = new URL(req.url);
    const page  = Math.max(1, parseInt(searchParams.get('page')  ?? '1',  10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') ?? '10', 10)));

    const record = await db.getQRByCode(uniqueCode);
    if (!record) {
      return errorResponse('No QR code found for the given unique code.', 'QR_NOT_FOUND', 404);
    }

    const result = await db.getScanLogs(uniqueCode, page, limit);
    return paginatedResponse(result.data, result.total, page, limit);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
