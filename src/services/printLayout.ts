import sharp, { OverlayOptions } from 'sharp';
import { db } from '../db';
import { generateQRImageBuffer } from './qrGenerator';
import { QRRecord } from '../types';

export interface PrintLayoutConfig {
  paperSize: 'A4' | 'A5' | 'Letter' | 'Custom';
  customWidth?: number;
  customHeight?: number;
  columns: number;
  rows: number;
  qrCodes: string[];
  showLabel: boolean;
  showUniqueCode: boolean;
  margin: number;
  padding: number;
}

/** Standard paper dimensions at 96 DPI (spec Section 3.4.1) */
const PAPER_DIMENSIONS: Record<'A4' | 'A5' | 'Letter', { width: number; height: number }> = {
  A4:     { width: 794,  height: 1123 },
  A5:     { width: 559,  height: 794  },
  Letter: { width: 816,  height: 1056 },
};

/**
 * Generates one or more print-ready page images (PNG buffers) from a list of QR unique codes.
 * Layout: QR codes are placed in a left-to-right, top-to-bottom grid.
 * If QR codes exceed one page's capacity, additional pages are generated.
 * Spec Section 3.4.
 */
export async function generatePrintLayout(config: PrintLayoutConfig): Promise<Buffer[]> {
  const { width: pageWidth, height: pageHeight } =
    config.paperSize === 'Custom'
      ? { width: config.customWidth ?? 794, height: config.customHeight ?? 1123 }
      : PAPER_DIMENSIONS[config.paperSize];

  const { columns, rows, margin, padding, qrCodes } = config;

  // Cell size formula from spec Section 3.4.2
  const cellWidth  = Math.floor((pageWidth  - (columns + 1) * margin) / columns);
  const cellHeight = Math.floor((pageHeight - (rows    + 1) * margin) / rows);
  const qrSize     = Math.min(cellWidth, cellHeight) - padding * 2;

  // Fetch all records and pre-render their images (skip codes not found in DB)
  type PageItem = { record: QRRecord; imgBuffer: Buffer };
  const items: PageItem[] = [];

  for (const code of qrCodes) {
    const record = await db.getQRByCode(code);
    if (!record) continue;
    const tempRecord: QRRecord = { ...record, sizePixels: qrSize };
    const imgBuffer = await generateQRImageBuffer(tempRecord);
    items.push({ record, imgBuffer });
  }

  if (items.length === 0) return [];

  const codesPerPage = columns * rows;
  const pages: Buffer[] = [];
  let itemIndex = 0;

  while (itemIndex < items.length) {
    const composites: OverlayOptions[] = [];

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        if (itemIndex >= items.length) break;

        const { record, imgBuffer } = items[itemIndex];

        // Cell top-left corner
        const x = margin + col * (cellWidth  + margin) + padding;
        const y = margin + row * (cellHeight + margin) + padding;

        composites.push({ input: imgBuffer, top: y, left: x });

        // Optional text below QR image (label and/or unique code)
        if (config.showLabel || config.showUniqueCode) {
          const labelText  = config.showLabel      ? (record.label ?? '') : '';
          const codeText   = config.showUniqueCode ? record.uniqueCode    : '';
          const displayText = [labelText, codeText].filter(Boolean).join(' · ');

          if (displayText) {
            try {
              const TextToSVG = require('text-to-svg');
              const path = require('path');
              
              // Load the downloaded font
              const fontPath = path.join(process.cwd(), 'public', 'fonts', 'Roboto-Regular.ttf');
              const textToSVG = TextToSVG.loadSync(fontPath);
              
              const options = { x: 0, y: 0, fontSize: 11, anchor: 'top', attributes: { fill: '#333333' } };
              const metrics = textToSVG.getMetrics(displayText, options);
              const svgPath = textToSVG.getSVG(displayText, options);
              
              // To center the text, calculate the X offset
              const textWidth = metrics.width;
              const textX = margin + col * (cellWidth + margin) + (cellWidth - textWidth) / 2;
              
              composites.push({
                input: Buffer.from(svgPath),
                top: Math.round(y + qrSize + 4),
                left: Math.round(Math.max(margin + col * (cellWidth + margin), textX)),
              });
            } catch (err) {
              console.error("Failed to render text to SVG:", err);
            }
          }
        }

        itemIndex++;
      }
    }

    // Compose white page with all QR composites
    const pageBuffer = await sharp({
      create: {
        width: pageWidth,
        height: pageHeight,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .composite(composites)
      .png()
      .toBuffer();

    pages.push(pageBuffer);
  }

  return pages;
}
