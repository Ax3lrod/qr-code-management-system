import { NextResponse } from 'next/server';
import { db } from '../../../db';
import { QRListFilters } from '../../../types';
import { errorResponse, paginatedResponse } from '../../../lib/apiResponse';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const page  = Math.max(1, parseInt(searchParams.get('page')  ?? '1',  10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') ?? '10', 10)));

    const filters: QRListFilters = {};
    const label    = searchParams.get('label');
    const isActive = searchParams.get('isActive');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo   = searchParams.get('dateTo');

    if (label)    filters.label    = label;
    if (isActive) filters.isActive = isActive;
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo)   filters.dateTo   = dateTo;

    const result = await db.listQRs(page, limit, filters);
    return paginatedResponse(result.data, result.total, page, limit);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to list QR codes';
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
