import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generatePrintLayout } from '../../../../services/printLayout';
import { errorResponse } from '../../../../lib/apiResponse';

const printSchema = z.object({
  paperSize: z.enum(['A4', 'A5', 'Letter', 'Custom']),
  customWidth: z.number().positive().optional(),
  customHeight: z.number().positive().optional(),
  columns: z.number().int().min(1).max(10),
  rows: z.number().int().min(1).max(20),
  qrCodes: z.array(z.string().length(12)).min(1, 'At least one QR code is required'),
  showLabel: z.boolean().default(false),
  showUniqueCode: z.boolean().default(false),
  margin: z.number().min(0).max(100).default(20),
  padding: z.number().min(0).max(50).default(10),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = printSchema.safeParse(body);

    if (!result.success) {
      return errorResponse('Invalid input', 'VALIDATION_ERROR', 400, result.error.flatten().fieldErrors);
    }

    const pages = await generatePrintLayout(result.data);

    if (pages.length === 0) {
      return errorResponse('No valid QR codes found for the provided unique codes.', 'NO_VALID_QRS', 404);
    }

    // If single page → return as PNG directly.
    // If multiple pages → return a JSON array of base64-encoded PNGs with metadata.
    // (Multi-page PDF would require a pdf-lib dependency; base64 JSON is a clean zero-dep approach.)
    if (pages.length === 1) {
      return new NextResponse(new Uint8Array(pages[0]), {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': 'attachment; filename="print-layout.png"',
        },
      });
    }

    // Multi-page: return JSON with array of base64 page images
    const pageData = pages.map((buf, i) => ({
      page: i + 1,
      format: 'image/png',
      data: buf.toString('base64'),
    }));

    return NextResponse.json({
      success: true,
      totalPages: pages.length,
      pages: pageData,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Print layout generation failed';
    console.error('Print layout error:', error);
    return errorResponse(message, 'INTERNAL_ERROR', 500);
  }
}
