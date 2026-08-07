export type DotShape = "square" | "dots" | "rounded" | "classy" | "classy-rounded" | "extra-rounded";
export type EyeOuter = "square" | "rounded";
export type EyeInner = "square" | "dot" | "rounded";
export type OverallShape = "square" | "circle" | "rounded-rectangle";
export type ErrorCorrection = "L" | "M" | "Q" | "H";
export type Tab = "generator" | "print" | "manage";

export interface QRConfig {
  originalUrl: string;
  label: string;
  dotShape: DotShape;
  eyeOuterShape: EyeOuter;
  eyeInnerShape: EyeInner;
  fgColor: string;
  bgColor: string;
  overallShape: OverallShape;
  errorCorrection: ErrorCorrection;
  logoUrl: string | null;
  sizePixels: number;
}

export interface GeneratedQR {
  uniqueCode: string;
  trackingUrl: string;
  imageStoragePath: string;
}

export interface QRRecord {
  uniqueCode: string;
  originalUrl: string;
  label?: string;
  scanCount: number;
  isActive: boolean;
  createdAt: string;
  imageStoragePath: string;
}
