import { describe, it, expect } from 'vitest';
import { errorResponse, successResponse, paginatedResponse } from '../lib/apiResponse';

// ─── Spec §4.1 — Structured Error Response Format ────────────────────────────
describe('errorResponse (spec §4.1)', () => {
  it('returns correct HTTP status code', async () => {
    const res = errorResponse('Not found', 'QR_NOT_FOUND', 404);
    expect(res.status).toBe(404);
  });

  it('includes "error: true" in the JSON body', async () => {
    const res = errorResponse('Not found', 'QR_NOT_FOUND', 404);
    const body = await res.json();
    expect(body.error).toBe(true);
  });

  it('includes "code" field in the JSON body', async () => {
    const res = errorResponse('Not found', 'QR_NOT_FOUND', 404);
    const body = await res.json();
    expect(body.code).toBe('QR_NOT_FOUND');
  });

  it('includes "message" field in the JSON body', async () => {
    const res = errorResponse('Not found', 'QR_NOT_FOUND', 404);
    const body = await res.json();
    expect(body.message).toBe('Not found');
  });

  it('includes "statusCode" field matching HTTP status (spec §4.1)', async () => {
    const res = errorResponse('Not found', 'QR_NOT_FOUND', 404);
    const body = await res.json();
    expect(body.statusCode).toBe(404);
  });

  it('includes "details" field when provided', async () => {
    const details = { field: ['required'] };
    const res = errorResponse('Validation error', 'VALIDATION_ERROR', 400, details);
    const body = await res.json();
    expect(body.details).toEqual(details);
  });

  it('omits "details" field when not provided', async () => {
    const res = errorResponse('Not found', 'QR_NOT_FOUND', 404);
    const body = await res.json();
    expect(body).not.toHaveProperty('details');
  });

  it('works for all standard status codes', async () => {
    const codes = [400, 401, 403, 404, 409, 500];
    for (const code of codes) {
      const res = errorResponse('Error', 'CODE', code);
      expect(res.status).toBe(code);
      const body = await res.json();
      expect(body.statusCode).toBe(code);
    }
  });
});

// ─── successResponse ──────────────────────────────────────────────────────────
describe('successResponse', () => {
  it('returns 200 by default', async () => {
    const res = successResponse({ id: 1 });
    expect(res.status).toBe(200);
  });

  it('returns custom status code', async () => {
    const res = successResponse({ id: 1 }, 201);
    expect(res.status).toBe(201);
  });

  it('includes "success: true" in body', async () => {
    const res = successResponse({ id: 1 });
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  it('includes data in body', async () => {
    const res = successResponse({ uniqueCode: 'ABC123DEF456' });
    const body = await res.json();
    expect(body.data).toEqual({ uniqueCode: 'ABC123DEF456' });
  });
});

// ─── paginatedResponse ────────────────────────────────────────────────────────
describe('paginatedResponse', () => {
  it('includes "success: true" in body', async () => {
    const res = paginatedResponse([], 0, 1, 10);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  it('calculates totalPages correctly', async () => {
    const res = paginatedResponse([], 25, 1, 10);
    const body = await res.json();
    expect(body.meta.totalPages).toBe(3); // ceil(25/10)
  });

  it('totalPages rounds up for partial pages', async () => {
    const res = paginatedResponse([], 11, 1, 10);
    const body = await res.json();
    expect(body.meta.totalPages).toBe(2);
  });

  it('includes meta fields: total, page, limit, totalPages', async () => {
    const res = paginatedResponse([{ id: 1 }], 50, 2, 5);
    const body = await res.json();
    expect(body.meta).toMatchObject({
      total: 50,
      page: 2,
      limit: 5,
      totalPages: 10,
    });
  });
});
