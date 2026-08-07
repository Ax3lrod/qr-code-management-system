# TalentYug QR Code Management System

> **Developed by Aryasatya Alaauddin** for the **TalentYug Backend Developer Technical Assessment**.

A production-ready QR Code Generator and Management System built with Next.js, featuring highly customizable QR codes, unique tracking (QUC), print layout generation, and scan analytics.

## Tech Stack

<div align="left">
  <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white" alt="Cloudinary" />
</div>
<br />

- **Framework**: Next.js 14+ (App Router) — For robust server-side rendering, API routes, and React components.
- **Language**: TypeScript (strict) — To ensure type safety, fewer runtime errors, and better developer experience.
- **Database**: MongoDB (via Mongoose) & Supabase (PostgreSQL) — Supports both databases using an adapter pattern.
- **QR Generation**: `qrcode` — Reliable, industry-standard library for generating the base QR code matrices.
- **Image Processing**: `sharp` — For compositing, shape masking, resizing, logo embedding, and print layouts on the server side.
- **Unique IDs**: `nanoid` — Fast, secure, URL-friendly unique string generator for the 12-character QUC.
- **Validation**: `zod` — Schema validation for strict API inputs and type inference.
- **Cloud Storage**: Cloudinary — For hosting the generated QR code PNG files and logos in production.
- **UI & Icons**: Tailwind CSS + Lucide React — For a responsive, modern, and clean interface without excessive boilerplate.
- **Testing**: Vitest — Blazing fast unit testing framework compatible with modern JS features.

## Architecture Overview

The system is designed with a clear separation of concerns, heavily utilizing Next.js Server Components and Route Handlers:

- **`/src/app`**: Contains the Next.js UI pages and API routes. The UI is a Single Page App (SPA) feel with tab navigation for Generator, Print Layout, and Manage.
- **`/src/lib`**: Shared utilities like `apiResponse` for standardized JSON errors/successes and `cloudinary` for image uploads.
- **`/src/services`**: Core business logic. 
  - `qrGenerator.ts`: Handles the complex logic of converting the `qrcode` matrix into an SVG/PNG, applying masks (circle, rounded rectangle), and embedding logos.
  - `printLayout.ts`: Calculates grid layouts (A4, Letter, etc.) and uses `sharp` to composite multiple QR codes onto a single canvas.
- **`/src/db`**: Database layer implementing the Adapter Pattern.
  - `adapter.ts`: Defines the `DBAdapter` interface.
  - `adapters/mongodb.ts` & `adapters/supabase.ts`: Implementations of the interface. Controlled by the `DB_PROVIDER` environment variable.
  - `models/`: Mongoose schemas.
- **`/src/types`**: TypeScript interfaces defining the core `QRRecord` and DTOs.
- **Data Flow**: User submits via UI -> API Route validates with Zod -> Service generates QUC (retries on collision) -> Service generates image buffer -> Uploads to Cloudinary -> DB Adapter saves record -> API returns URL. Verification flows directly check the DB Adapter and increment scan logs before redirecting.

## Database Schema

```typescript
// QRRecord Structure (TypeScript representation of the DB Schema)
export interface QRRecord {
  id?: string;
  _id?: string; // ObjectId if MongoDB
  uniqueCode: string; // The 12-char QUC (Indexed, Unique)
  originalUrl: string; // User's target URL
  trackingUrl: string; // The system verify URL embedded in the QR
  label?: string; // Optional human-readable label
  dotShape: 'square' | 'dots' | 'rounded' | 'classy' | 'classy-rounded' | 'extra-rounded';
  eyeOuterShape: 'square' | 'rounded';
  eyeInnerShape: 'square' | 'dot' | 'rounded';
  fgColor: string; // Hex color
  bgColor: string; // Hex color
  overallShape: 'square' | 'circle' | 'rounded-rectangle';
  errorCorrection: 'L' | 'M' | 'Q' | 'H';
  logoUrl: string | null; // URL of uploaded logo
  sizePixels: number;
  imageStoragePath: string; // Cloudinary URL
  scanCount: number; // Starts at 0
  scanLogs: {
    scannedAt: Date;
    ipAddress: string;
    userAgent: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  isActive: boolean;
}
```

## Setup & Installation

**Prerequisites:** Node.js 20+ installed.

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd talentyug
   ```
2. **Install dependencies**
   ```bash
   npm install
   ```
3. **Environment Setup**
   Copy `.env.example` to `.env.local` and fill in your credentials.
   ```bash
   cp .env.example .env.local
   ```
   *(Ensure you have a MongoDB Atlas connection string and Cloudinary API keys ready).*
4. **Run the development server**
   ```bash
   npm run dev
   ```
5. **Access the Application**
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DB_PROVIDER` | Yes | Which DB to use: `"mongodb"` or `"supabase"`. |
| `MONGODB_URI` | Yes (if mongodb) | MongoDB connection string (e.g., MongoDB Atlas). |
| `SUPABASE_URL` | Yes (if supabase) | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Yes (if supabase) | Supabase public/anon key. |
| `NEXT_PUBLIC_BASE_URL`| Yes | Public URL of the app (e.g., `http://localhost:3000`). Crucial for tracking links. |
| `CLOUDINARY_CLOUD_NAME`| Yes | Cloudinary cloud name for storing images. |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API Key. |
| `CLOUDINARY_API_SECRET`| Yes | Cloudinary API Secret. |
| `QR_IMAGE_STORAGE_PATH`| No | Local path fallback (ignored when using Cloudinary integration). |

## API Reference

Comprehensive OpenAPI documentation is available via the Scalar UI. Run the application and visit:
**`http://localhost:3000/docs`**

You can also import the `TalentYug_QR_API.postman_collection.json` file at the root of the project into Postman.

All successful responses follow: `{ "success": true, "data": ... }`.
All error responses follow: `{ "error": true, "code": "...", "message": "...", "statusCode": ... }`.

| Method | Endpoint | Request Body | Response | Description |
|---|---|---|---|---|
| POST | `/api/qr/generate` | `CreateQRDto` (originalUrl, colors, shapes, etc.) | `{ uniqueCode, trackingUrl, imageStoragePath... }` | Generates QUC, image, uploads, and saves to DB. |
| GET | `/api/qr` | *Query:* `page`, `limit`, `label`, `isActive`, `dateFrom`, `dateTo` | `{ data: QRRecord[], meta: { total, page... } }` | Lists QR codes with pagination and filtering. |
| GET | `/api/qr/:uniqueCode` | None | `QRRecord` | Retrieves full details of a specific QR code. |
| PATCH| `/api/qr/:uniqueCode` | `UpdateQRDto` (Partial QR attributes) | `QRRecord` | Partially updates a QR code (e.g. changing label or URL). |
| DELETE| `/api/qr/:uniqueCode`| None | `{ success: true, message: string }` | Hard deletes a QR code from the database permanently. |
| POST | `/api/qr/:code/activate`| `{ isActive: boolean }` | `{ success: true, message: string }` | Toggles the soft-delete `isActive` state of a QR code. |
| GET | `/verify/:uniqueCode`| None | Redirects OR `{ status: 'verified', ... }` (if JSON) | Logs scan (IP, UA) and increments count. Redirects to original URL. |
| POST | `/api/qr/upload-logo`| `FormData` with `file` (image) | `{ url: string }` | Uploads an image to Cloudinary to be used as a logo. |
| POST | `/api/qr/print-layout`| `{ paperSize, columns, rows, qrCodes: string[], margin, padding, showLabel, showUniqueCode }` | Binary PNG Image | Generates the composited sticker sheet print layout. |
| GET | `/api/qr/:code/scan-logs`| *Query:* `page`, `limit` | `{ data: ScanLog[], meta: { total, ... } }` | Paginated history of scans for a specific QR. |

## QR Customization Options

| Parameter | Type | Supported Values |
|---|---|---|
| `dotShape` | Enum | `square`, `dots`, `rounded`, `classy`, `classy-rounded`, `extra-rounded` |
| `eyeOuterShape` | Enum | `square`, `rounded` |
| `eyeInnerShape` | Enum | `square`, `dot`, `rounded` |
| `overallShape` | Enum | `square`, `circle`, `rounded-rectangle` |
| `errorCorrection` | Enum | `L`, `M`, `Q`, `H` |
| `fgColor` / `bgColor` | Hex | Any valid Hex (e.g. `#000000`, `#ffffff`) |
| `sizePixels` | Number | `200` to `2000` |

## Print Layout Logic

The print layout system takes an array of QUCs and dynamically calculates a grid layout based on the requested paper dimensions (A4, Letter, A5 at 96 DPI), margins, and columns. 
1. It calculates `cellSize = floor((pageWidth - (columns + 1) * margin) / columns)`.
2. It fetches all the requested QR code images from Cloudinary as array buffers.
3. It uses `sharp` to composite these images onto a blank canvas of the target paper size.
4. It iterates over the grid, calculating exact `(x, y)` coordinates for each cell based on the row/col index and margins.
5. If labels or QUCs are enabled, it generates SVG text overlays and composites them beneath each QR cell within the padding.
6. It generates pages sequentially. If requested QRs exceed a single page's capacity, it correctly handles overflow (currently outputs the first page, extendable to ZIP or PDF).

## Unique Code & Tracking

1. **Generation:** `nanoid` is configured with a custom alphabet (`A-Z`, `0-9`) to generate a 12-character string.
2. **Collision Resilience:** Before saving, the DB is queried. If the code exists, it retries up to 5 times. If all fail, it throws a 500 error.
3. **Embedding:** The QR code encodes `NEXT_PUBLIC_BASE_URL/verify/<QUC>`.
4. **Verification Flow:** When scanned, the device visits the `/verify/<QUC>` endpoint.
   - The endpoint checks if `isActive == true`.
   - It captures the `x-forwarded-for` IP and `user-agent`.
   - It issues an atomic update (MongoDB `$inc` and `$push`) to log the scan and increment the count.
   - Finally, it issues a 302 redirect to the `originalUrl`.

## Known Limitations & Future Improvements

- **Multi-page Print Layout Delivery:** Currently, the API only returns the first page of the print layout if the number of QR codes exceeds the grid capacity. A future improvement would be to return a multi-page PDF or a ZIP file containing multiple PNGs.
- **Atomic Operations in Supabase:** The Supabase adapter currently does a read-then-write for `incrementScan`, which is susceptible to race conditions under heavy load. This should be moved to a Postgres RPC function for atomic increments.
- **Frontend Validation:** Some edge-case validation on the frontend (like extremely massive padding values on print layouts) relies on server-side 400 errors instead of pre-emptive UI blocking.
- **Authentication:** As per requirements, there is no auth. In a real system, the Management tab would be protected by NextAuth or Clerk, and queries would be scoped by `createdBy`.

## Time Taken

Approximately 6 hours of active development time, focused heavily on architectural patterns (Adapters), robust image processing with Sharp, and strict API validation.
