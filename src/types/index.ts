export interface ScanLog {
  scannedAt: Date;
  ipAddress: string;
  userAgent: string;
}

export interface QRRecord {
  id?: string;
  _id?: string;
  uniqueCode: string;
  originalUrl: string;
  trackingUrl: string;
  label?: string;
  dotShape: 'square' | 'dots' | 'rounded' | 'classy' | 'classy-rounded' | 'extra-rounded';
  eyeOuterShape: 'square' | 'rounded';
  eyeInnerShape: 'square' | 'dot' | 'rounded';
  fgColor: string;
  bgColor: string;
  overallShape: 'square' | 'circle' | 'rounded-rectangle';
  errorCorrection: 'L' | 'M' | 'Q' | 'H';
  logoUrl: string | null;
  sizePixels: number;
  imageStoragePath: string;
  scanCount: number;
  scanLogs: ScanLog[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  isActive: boolean;
}

/** Filter options for listing QR codes */
export interface QRListFilters {
  label?: string;
  isActive?: string; // 'true' | 'false' — comes as string from query params
  dateFrom?: string; // ISO date string
  dateTo?: string;   // ISO date string
}

/** DTO for creating a new QR code */
export type CreateQRDto = Omit<
  QRRecord,
  'id' | '_id' | 'uniqueCode' | 'trackingUrl' | 'scanCount' | 'scanLogs' | 'createdAt' | 'updatedAt' | 'isActive' | 'imageStoragePath'
> & {
  originalUrl: string;
};
