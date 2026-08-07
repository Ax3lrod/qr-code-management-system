import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock the db module so generateUniqueCode doesn't need a real DB ──────────
vi.mock('../db', () => ({
  db: {
    getQRByCode: vi.fn(),
  },
}));

import { db } from '../db';
import { generateUniqueCode, generateQRSVG } from '../services/qrGenerator';
import { QRRecord } from '../types';

// ─── Spec Section 3.2.1 — Unique Code Generation ─────────────────────────────
describe('generateUniqueCode (spec §3.2.1)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns a 12-character string', async () => {
    vi.mocked(db.getQRByCode).mockResolvedValue(null);
    const code = await generateUniqueCode();
    expect(code).toHaveLength(12);
  });

  it('contains only uppercase alphanumeric characters (A-Z, 0-9)', async () => {
    vi.mocked(db.getQRByCode).mockResolvedValue(null);
    const code = await generateUniqueCode();
    expect(code).toMatch(/^[A-Z0-9]{12}$/);
  });

  it('generates different codes on successive calls', async () => {
    vi.mocked(db.getQRByCode).mockResolvedValue(null);
    const codes = await Promise.all(Array.from({ length: 20 }, () => generateUniqueCode()));
    const unique = new Set(codes);
    // Very high probability all 20 will be different (1 in 36^12 collision chance)
    expect(unique.size).toBe(20);
  });

  it('retries when a collision is detected, and returns the second generated code', async () => {
    // First call: code already exists → second call: no collision
    vi.mocked(db.getQRByCode)
      .mockResolvedValueOnce({ uniqueCode: 'EXISTING00001' } as QRRecord) // collision
      .mockResolvedValueOnce(null);                                         // success

    const code = await generateUniqueCode();
    expect(code).toHaveLength(12);
    expect(code).toMatch(/^[A-Z0-9]{12}$/);
    // DB was checked exactly twice
    expect(vi.mocked(db.getQRByCode)).toHaveBeenCalledTimes(2);
  });

  it('retries up to 5 times and throws if all attempts collide (spec: return 500)', async () => {
    // All 5 attempts return an existing record
    vi.mocked(db.getQRByCode).mockResolvedValue({ uniqueCode: 'COLLISION001' } as QRRecord);

    await expect(generateUniqueCode()).rejects.toThrow(
      'Failed to generate a unique QUC after 5 retries'
    );
    // Exactly 5 DB lookups attempted
    expect(vi.mocked(db.getQRByCode)).toHaveBeenCalledTimes(5);
  });

  it('succeeds on the 5th retry (boundary: last allowed attempt)', async () => {
    vi.mocked(db.getQRByCode)
      .mockResolvedValueOnce({ uniqueCode: 'C1' } as QRRecord) // 1st collision
      .mockResolvedValueOnce({ uniqueCode: 'C2' } as QRRecord) // 2nd collision
      .mockResolvedValueOnce({ uniqueCode: 'C3' } as QRRecord) // 3rd collision
      .mockResolvedValueOnce({ uniqueCode: 'C4' } as QRRecord) // 4th collision
      .mockResolvedValueOnce(null);                             // 5th: success

    const code = await generateUniqueCode();
    expect(code).toMatch(/^[A-Z0-9]{12}$/);
    expect(vi.mocked(db.getQRByCode)).toHaveBeenCalledTimes(5);
  });
});

// ─── generateQRSVG — SVG structure & shape tests ─────────────────────────────
const baseRecord: QRRecord = {
  uniqueCode: 'TEST00000001',
  originalUrl: 'https://example.com',
  trackingUrl: 'https://example.com/verify/TEST00000001',
  label: 'Test QR',
  dotShape: 'square',
  eyeOuterShape: 'square',
  eyeInnerShape: 'square',
  fgColor: '#000000',
  bgColor: '#ffffff',
  overallShape: 'square',
  errorCorrection: 'H',
  logoUrl: null,
  sizePixels: 300,
  imageStoragePath: '',
  scanCount: 0,
  scanLogs: [],
  isActive: true,
  createdBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('generateQRSVG (spec §3.1 customization)', () => {
  it('returns a valid SVG string', () => {
    const svg = generateQRSVG(baseRecord);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it('embeds the foreground color', () => {
    const svg = generateQRSVG({ ...baseRecord, fgColor: '#ff0000' });
    expect(svg).toContain('#ff0000');
  });

  it('embeds the background color', () => {
    const svg = generateQRSVG({ ...baseRecord, bgColor: '#ffee00' });
    expect(svg).toContain('#ffee00');
  });

  it('uses <circle> elements for dots shape', () => {
    const svg = generateQRSVG({ ...baseRecord, dotShape: 'dots' });
    // Data dots should be circles
    expect(svg).toMatch(/<circle[^/]*r="0\.45"/);
  });

  it('uses <rect> with rx for rounded dot shape', () => {
    const svg = generateQRSVG({ ...baseRecord, dotShape: 'rounded' });
    expect(svg).toMatch(/<rect[^/]*rx="0\.25"/);
  });

  it('uses <rect> with rx=0.45 for extra-rounded dot shape', () => {
    const svg = generateQRSVG({ ...baseRecord, dotShape: 'extra-rounded' });
    expect(svg).toMatch(/<rect[^/]*rx="0\.45"/);
  });

  it('uses plain <rect> (no rx) for square dot shape data modules', () => {
    const svg = generateQRSVG({ ...baseRecord, dotShape: 'square', eyeOuterShape: 'square', eyeInnerShape: 'square' });
    // Data module rects for square shape: <rect x="N" y="N" width="1" height="1" fill="currentColor" />
    // They have width="1" which differentiates them from eye rects (width="6" or width="3")
    expect(svg).toMatch(/<rect x="[\d.]+" y="[\d.]+" width="1" height="1" fill="currentColor" \/>/);
    // And those specific rects should NOT have rx
    const dataModuleRects = svg.match(/<rect x="[\d.]+" y="[\d.]+" width="1" height="1"[^/]*\/>/g) ?? [];
    dataModuleRects.forEach((r) => expect(r).not.toContain('rx'));
  });

  it('uses <circle> for eye inner dot shape', () => {
    const svg = generateQRSVG({ ...baseRecord, eyeInnerShape: 'dot' });
    // Eye inner dot renders as <circle cx="3.5" ...>
    expect(svg).toMatch(/<circle cx="[0-9.]+" cy="[0-9.]+" r="1\.5"/);
  });

  it('uses rounded rx on outer eye when eyeOuterShape=rounded', () => {
    const svg = generateQRSVG({ ...baseRecord, eyeOuterShape: 'rounded' });
    // Outer eye border has rx="1.5"
    expect(svg).toMatch(/<rect[^/]*rx="1\.5"/);
  });

  it('outputs correct width/height attributes for sizePixels', () => {
    const svg = generateQRSVG({ ...baseRecord, sizePixels: 512 });
    expect(svg).toContain('width="512"');
    expect(svg).toContain('height="512"');
  });

  it('has no background rect when bgColor is fully transparent (#xxxxxx00)', () => {
    const svg = generateQRSVG({ ...baseRecord, bgColor: '#ffffff00' });
    // Transparent: the background rect should be skipped
    expect(svg).not.toContain('fill="#ffffff00"');
  });

  it('circle shape keeps the QR close to square scale', () => {
    const svgSquare = generateQRSVG({ ...baseRecord, overallShape: 'square' });
    const svgCircle = generateQRSVG({ ...baseRecord, overallShape: 'circle' });
    // Extract viewBox values
    const getViewBox = (s: string) => {
      const m = s.match(/viewBox="([^"]+)"/);
      return m ? m[1].split(' ').map(Number) : [];
    };
    const [, , wSquare] = getViewBox(svgSquare);
    const [, , wCircle] = getViewBox(svgCircle);
    expect(wCircle).toBeGreaterThan(wSquare);
    // Circle padding is intentionally modest: the QR should fill roughly 80%
    // of the output, rather than shrinking to roughly two-thirds.
    expect(wCircle / wSquare).toBeLessThan(1.3);
  });
});
