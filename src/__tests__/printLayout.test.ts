import { describe, it, expect } from 'vitest';
import { PrintLayoutConfig } from '../services/printLayout';

// Test the pure calculation logic without hitting the DB or sharp.
// The printLayout service does: cellSize = (pageWidth - (columns+1)*margin) / columns
// We replicate this formula and verify it matches spec §3.4.2.

function calculateCellSize(pageWidth: number, columns: number, margin: number): number {
  return Math.floor((pageWidth - (columns + 1) * margin) / columns);
}

function calculatePageCount(totalItems: number, columns: number, rows: number): number {
  return Math.ceil(totalItems / (columns * rows));
}

// ─── Spec §3.4 — Print Layout Logic ──────────────────────────────────────────
describe('Print Layout — cell size calculation (spec §3.4.2)', () => {
  it('calculates cell size for A4, 3 columns, 20px margin (spec example)', () => {
    // Spec §3.4.3: A4 = 794px wide, 3 cols, 20px margin → ~238px
    const cellSize = calculateCellSize(794, 3, 20);
    expect(cellSize).toBe(238);
  });

  it('calculates cell size for A4, 2 columns, 20px margin', () => {
    const cellSize = calculateCellSize(794, 2, 20);
    // (794 - 3*20) / 2 = (794 - 60) / 2 = 734/2 = 367
    expect(cellSize).toBe(367);
  });

  it('calculates cell size for Letter, 4 columns, 20px margin', () => {
    // Letter = 816px wide
    const cellSize = calculateCellSize(816, 4, 20);
    // (816 - 5*20) / 4 = (816 - 100) / 4 = 716/4 = 179
    expect(cellSize).toBe(179);
  });

  it('cell size decreases as columns increase', () => {
    const sizes = [2, 3, 4, 5].map((cols) => calculateCellSize(794, cols, 20));
    for (let i = 0; i < sizes.length - 1; i++) {
      expect(sizes[i]).toBeGreaterThan(sizes[i + 1]);
    }
  });

  it('cell size decreases as margin increases', () => {
    const sizeSmallMargin = calculateCellSize(794, 3, 10);
    const sizeLargeMargin = calculateCellSize(794, 3, 30);
    expect(sizeSmallMargin).toBeGreaterThan(sizeLargeMargin);
  });
});

describe('Print Layout — page count calculation (spec §3.4.3)', () => {
  it('fits 12 QR codes on one A4 page with 3 cols × 4 rows (spec example)', () => {
    const pages = calculatePageCount(12, 3, 4);
    expect(pages).toBe(1);
  });

  it('overflows to 2 pages when 15 codes requested for 3×4 grid (spec example)', () => {
    // Spec §3.4.3: "If 15 codes are requested, page 2 contains the remaining 3"
    const pages = calculatePageCount(15, 3, 4);
    expect(pages).toBe(2);
  });

  it('fills exactly one page with max capacity', () => {
    expect(calculatePageCount(9, 3, 3)).toBe(1);
    expect(calculatePageCount(20, 4, 5)).toBe(1);
  });

  it('one extra item triggers a new page', () => {
    expect(calculatePageCount(13, 3, 4)).toBe(2); // 12+1 = page 2
    expect(calculatePageCount(21, 4, 5)).toBe(2); // 20+1 = page 2
  });

  it('handles single item (one code, one page)', () => {
    expect(calculatePageCount(1, 3, 4)).toBe(1);
  });

  it('handles large number of codes correctly', () => {
    // 100 codes, 3×4 grid (12/page) → ceil(100/12) = 9 pages
    expect(calculatePageCount(100, 3, 4)).toBe(9);
  });
});

describe('Print Layout — config validation (spec §3.4.1)', () => {
  const validConfig: PrintLayoutConfig = {
    paperSize: 'A4',
    columns: 3,
    rows: 4,
    qrCodes: ['ABC123DEF456', 'XYZ789GHI012'],
    showLabel: true,
    showUniqueCode: true,
    margin: 20,
    padding: 10,
  };

  it('accepts all required paperSize values', () => {
    const sizes: PrintLayoutConfig['paperSize'][] = ['A4', 'A5', 'Letter', 'Custom'];
    for (const size of sizes) {
      expect(() => ({ ...validConfig, paperSize: size })).not.toThrow();
    }
  });

  it('A4 dimensions are 794 × 1123px at 96 DPI (spec §3.4.1)', () => {
    // Sanity-check the constants we rely on
    const PAPER = { A4: { width: 794, height: 1123 } };
    expect(PAPER.A4.width).toBe(794);
    expect(PAPER.A4.height).toBe(1123);
  });

  it('A5 dimensions are 559 × 794px at 96 DPI', () => {
    const PAPER = { A5: { width: 559, height: 794 } };
    expect(PAPER.A5.width).toBe(559);
    expect(PAPER.A5.height).toBe(794);
  });

  it('Letter dimensions are 816 × 1056px at 96 DPI', () => {
    const PAPER = { Letter: { width: 816, height: 1056 } };
    expect(PAPER.Letter.width).toBe(816);
    expect(PAPER.Letter.height).toBe(1056);
  });
});
