import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QRRecord, ScanLog } from '../types';

// vi.mock calls are hoisted to the top of the file by Vitest, which means any
// variables referenced inside the factory must also be hoisted using vi.hoisted().
const mockModel = vi.hoisted(() => ({
  create: vi.fn(),
  findOne: vi.fn(),
  updateOne: vi.fn(),
  find: vi.fn(),
  countDocuments: vi.fn(),
}));

vi.mock('../db/models/QRRecord', () => ({
  QRRecordModel: mockModel,
}));

// Stub connectMongo to a no-op so no real DB connection happens in tests
vi.mock('../db/adapters/mongodb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../db/adapters/mongodb')>();
  return { ...actual, connectMongo: vi.fn().mockResolvedValue(undefined) };
});

import { MongoAdapter } from '../db/adapters/mongodb';

const adapter = new MongoAdapter();

// ─── Shared test data ─────────────────────────────────────────────────────────
const mockRecord: QRRecord = {
  uniqueCode: 'ABC123DEF456',
  originalUrl: 'https://netflix.com',
  trackingUrl: 'https://app.com/verify/ABC123DEF456',
  label: 'Test',
  dotShape: 'square',
  eyeOuterShape: 'square',
  eyeInnerShape: 'square',
  fgColor: '#000000',
  bgColor: '#ffffff',
  overallShape: 'square',
  errorCorrection: 'H',
  logoUrl: null,
  sizePixels: 512,
  imageStoragePath: 'https://res.cloudinary.com/test/image/upload/qr.png',
  scanCount: 0,
  scanLogs: [],
  isActive: true,
  createdBy: 'test-user',
  createdAt: new Date('2025-01-10T08:00:00Z'),
  updatedAt: new Date('2025-01-10T08:00:00Z'),
};

// ─── Spec §3.2.2 — Database Record Structure ──────────────────────────────────
describe('MongoAdapter — createQR (spec §3.2.2)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('calls Model.create and returns the record', async () => {
    mockModel.create.mockResolvedValueOnce({
      ...mockRecord,
      toJSON: () => mockRecord,
    });

    const result = await adapter.createQR(mockRecord);
    expect(mockModel.create).toHaveBeenCalledTimes(1);
    expect(result.uniqueCode).toBe('ABC123DEF456');
  });

  it('returned record contains all required schema fields (spec §3.2.2)', async () => {
    mockModel.create.mockResolvedValueOnce({ ...mockRecord, toJSON: () => mockRecord });

    const result = await adapter.createQR(mockRecord);
    const requiredFields: (keyof QRRecord)[] = [
      'uniqueCode', 'originalUrl', 'trackingUrl', 'label',
      'dotShape', 'eyeOuterShape', 'eyeInnerShape',
      'fgColor', 'bgColor', 'overallShape', 'errorCorrection',
      'logoUrl', 'sizePixels', 'imageStoragePath',
      'scanCount', 'scanLogs', 'isActive', 'createdBy',
    ];
    for (const field of requiredFields) {
      expect(result).toHaveProperty(field);
    }
  });

  it('scanCount starts at 0 on creation (spec §3.2.2)', async () => {
    const withZeroCount = { ...mockRecord, scanCount: 0 };
    mockModel.create.mockResolvedValueOnce({ ...withZeroCount, toJSON: () => withZeroCount });

    const result = await adapter.createQR(withZeroCount);
    expect(result.scanCount).toBe(0);
  });
});

// ─── Spec §3.2 — getQRByCode ─────────────────────────────────────────────────
describe('MongoAdapter — getQRByCode', () => {
  beforeEach(() => vi.resetAllMocks());

  it('returns the record when uniqueCode exists', async () => {
    mockModel.findOne.mockReturnValueOnce({ lean: () => mockRecord });

    const result = await adapter.getQRByCode('ABC123DEF456');
    expect(result).not.toBeNull();
    expect(result?.uniqueCode).toBe('ABC123DEF456');
  });

  it('returns null when uniqueCode does not exist', async () => {
    mockModel.findOne.mockReturnValueOnce({ lean: () => null });

    const result = await adapter.getQRByCode('NOTEXISTING1');
    expect(result).toBeNull();
  });
});

// ─── Spec §3.3 — incrementScan (verification system) ────────────────────────
describe('MongoAdapter — incrementScan (spec §3.3)', () => {
  beforeEach(() => vi.resetAllMocks());

  const scanLog: ScanLog = {
    scannedAt: new Date(),
    ipAddress: '192.168.1.1',
    userAgent: 'Mozilla/5.0',
  };

  it('calls updateOne with $inc and $push operators', async () => {
    mockModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });

    await adapter.incrementScan('ABC123DEF456', scanLog);

    expect(mockModel.updateOne).toHaveBeenCalledWith(
      { uniqueCode: 'ABC123DEF456' },
      { $inc: { scanCount: 1 }, $push: { scanLogs: scanLog } }
    );
  });

  it('increments scanCount by exactly 1', async () => {
    mockModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    await adapter.incrementScan('ABC123DEF456', scanLog);
    const [, update] = mockModel.updateOne.mock.calls[0];
    expect(update.$inc.scanCount).toBe(1);
  });

  it('pushes correct scan log fields (scannedAt, ipAddress, userAgent)', async () => {
    mockModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    await adapter.incrementScan('ABC123DEF456', scanLog);
    const [, update] = mockModel.updateOne.mock.calls[0];
    expect(update.$push.scanLogs).toHaveProperty('scannedAt');
    expect(update.$push.scanLogs).toHaveProperty('ipAddress');
    expect(update.$push.scanLogs).toHaveProperty('userAgent');
  });
});

// ─── Spec §3.3 — deactivateQR / activateQR ───────────────────────────────────
describe('MongoAdapter — deactivateQR / activateQR (spec §3.3)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('deactivateQR sets isActive to false', async () => {
    mockModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    await adapter.deactivateQR('ABC123DEF456');
    expect(mockModel.updateOne).toHaveBeenCalledWith(
      { uniqueCode: 'ABC123DEF456' },
      { isActive: false }
    );
  });

  it('activateQR sets isActive to true', async () => {
    mockModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    await adapter.activateQR('ABC123DEF456');
    expect(mockModel.updateOne).toHaveBeenCalledWith(
      { uniqueCode: 'ABC123DEF456' },
      { isActive: true }
    );
  });
});

// ─── Spec §3.5 GET /api/qr — listQRs filtering ───────────────────────────────
describe('MongoAdapter — listQRs (spec §3.5 filtering)', () => {
  beforeEach(() => vi.resetAllMocks());

  const chainMock = (data: unknown[]) => ({
    sort: () => ({ skip: () => ({ limit: () => ({ lean: () => data }) }) }),
  });

  it('applies isActive=true filter', async () => {
    mockModel.find.mockReturnValueOnce(chainMock([]));
    mockModel.countDocuments.mockResolvedValueOnce(0);

    await adapter.listQRs(1, 10, { isActive: 'true' });
    const [query] = mockModel.find.mock.calls[0];
    expect(query.isActive).toBe(true);
  });

  it('applies isActive=false filter', async () => {
    mockModel.find.mockReturnValueOnce(chainMock([]));
    mockModel.countDocuments.mockResolvedValueOnce(0);

    await adapter.listQRs(1, 10, { isActive: 'false' });
    const [query] = mockModel.find.mock.calls[0];
    expect(query.isActive).toBe(false);
  });

  it('applies label filter as case-insensitive regex', async () => {
    mockModel.find.mockReturnValueOnce(chainMock([]));
    mockModel.countDocuments.mockResolvedValueOnce(0);

    await adapter.listQRs(1, 10, { label: 'office' });
    const [query] = mockModel.find.mock.calls[0];
    expect(query.label).toMatchObject({ $regex: 'office', $options: 'i' });
  });

  it('applies dateFrom / dateTo range on createdAt', async () => {
    mockModel.find.mockReturnValueOnce(chainMock([]));
    mockModel.countDocuments.mockResolvedValueOnce(0);

    await adapter.listQRs(1, 10, { dateFrom: '2025-01-01', dateTo: '2025-12-31' });
    const [query] = mockModel.find.mock.calls[0];
    expect(query.createdAt.$gte).toBeInstanceOf(Date);
    expect(query.createdAt.$lte).toBeInstanceOf(Date);
  });

  it('returns paginated result with total count', async () => {
    mockModel.find.mockReturnValueOnce(chainMock([mockRecord]));
    mockModel.countDocuments.mockResolvedValueOnce(1);

    const result = await adapter.listQRs(1, 10);
    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(1);
  });
});

// ─── Spec §3.2 — getScanLogs pagination ──────────────────────────────────────
describe('MongoAdapter — getScanLogs pagination & sort (spec §3.2.2)', () => {
  beforeEach(() => vi.resetAllMocks());

  const makeLogs = (n: number): ScanLog[] =>
    Array.from({ length: n }, (_, i) => ({
      scannedAt: new Date(Date.now() - i * 1000),
      ipAddress: `192.168.0.${i}`,
      userAgent: 'TestAgent',
    }));

  it('returns empty when QR not found', async () => {
    mockModel.findOne.mockReturnValueOnce({ lean: () => null });
    const result = await adapter.getScanLogs('NOTFOUND0001', 1, 10);
    expect(result.data).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('returns all logs when fewer than page limit', async () => {
    const logs = makeLogs(3);
    mockModel.findOne.mockReturnValueOnce({ lean: () => ({ scanLogs: logs }) });
    const result = await adapter.getScanLogs('ABC123DEF456', 1, 10);
    expect(result.total).toBe(3);
    expect(result.data).toHaveLength(3);
  });

  it('paginates page 1 of 2 correctly (15 logs, limit 10)', async () => {
    const logs = makeLogs(15);
    mockModel.findOne.mockReturnValueOnce({ lean: () => ({ scanLogs: logs }) });
    const result = await adapter.getScanLogs('ABC123DEF456', 1, 10);
    expect(result.data).toHaveLength(10);
    expect(result.total).toBe(15);
  });

  it('paginates page 2 of 2 correctly (15 logs, limit 10)', async () => {
    const logs = makeLogs(15);
    mockModel.findOne.mockReturnValueOnce({ lean: () => ({ scanLogs: logs }) });
    const result = await adapter.getScanLogs('ABC123DEF456', 2, 10);
    expect(result.data).toHaveLength(5);
    expect(result.total).toBe(15);
  });

  it('returns logs most-recent-first (descending sort)', async () => {
    const older = new Date('2025-01-01T00:00:00Z');
    const newer = new Date('2025-06-01T00:00:00Z');
    const logs: ScanLog[] = [
      { scannedAt: older, ipAddress: '1.1.1.1', userAgent: 'A' },
      { scannedAt: newer, ipAddress: '2.2.2.2', userAgent: 'B' },
    ];
    mockModel.findOne.mockReturnValueOnce({ lean: () => ({ scanLogs: logs }) });
    const result = await adapter.getScanLogs('ABC123DEF456', 1, 10);
    expect(result.data[0].scannedAt).toEqual(newer);
    expect(result.data[1].scannedAt).toEqual(older);
  });
});
