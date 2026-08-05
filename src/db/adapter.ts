import { QRRecord, ScanLog, QRListFilters } from '../types';

/** Fields that can be updated via PATCH /api/qr/:code */
export type UpdateQRDto = Partial<Pick<
  QRRecord,
  | 'originalUrl'
  | 'label'
  | 'dotShape'
  | 'eyeOuterShape'
  | 'eyeInnerShape'
  | 'fgColor'
  | 'bgColor'
  | 'overallShape'
  | 'errorCorrection'
  | 'logoUrl'
  | 'sizePixels'
  | 'imageStoragePath'
>>;

export interface DBAdapter {
  createQR(data: Omit<QRRecord, 'id' | '_id' | 'createdAt' | 'updatedAt'>): Promise<QRRecord>;
  getQRByCode(uniqueCode: string): Promise<QRRecord | null>;
  updateQR(uniqueCode: string, data: UpdateQRDto): Promise<QRRecord | null>;
  deleteQR(uniqueCode: string): Promise<void>;
  incrementScan(uniqueCode: string, log: ScanLog): Promise<void>;
  listQRs(page: number, limit: number, filters?: QRListFilters): Promise<{ data: QRRecord[]; total: number }>;
  deactivateQR(uniqueCode: string): Promise<void>;
  activateQR(uniqueCode: string): Promise<void>;
  getScanLogs(uniqueCode: string, page: number, limit: number): Promise<{ data: ScanLog[]; total: number }>;
}
