import { NextResponse } from 'next/server';

/**
 * Consistent error response format as required by spec Section 4.1.
 * Always includes statusCode in the JSON body AND as the HTTP status.
 */
export function errorResponse(
  message: string,
  code: string,
  statusCode: number,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: true,
      code,
      message,
      statusCode,
      ...(details !== undefined && { details }),
    },
    { status: statusCode }
  );
}

/**
 * Consistent success response wrapper.
 */
export function successResponse(data: unknown, statusCode = 200) {
  return NextResponse.json({ success: true, data }, { status: statusCode });
}

/**
 * Paginated success response wrapper.
 */
export function paginatedResponse(
  data: unknown[],
  total: number,
  page: number,
  limit: number
) {
  return NextResponse.json({
    success: true,
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  });
}
