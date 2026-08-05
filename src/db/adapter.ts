import { QRRecord, ScanLog, QRListFilters } from '../types';

export interface DBAdapter {
  createQR(data: Omit<QRRecord, 'id' | '_id' | 'createdAt' | 'updatedAt'>): Promise<QRRecord>;
  getQRByCode(uniqueCode: string): Promise<QRRecord | null>;
  incrementScan(uniqueCode: string, log: ScanLog): Promise<void>;
  listQRs(page: number, limit: number, filters?: QRListFilters): Promise<{ data: QRRecord[]; total: number }>;
  deactivateQR(uniqueCode: string): Promise<void>;
  activateQR(uniqueCode: string): Promise<void>;
  getScanLogs(uniqueCode: string, page: number, limit: number): Promise<{ data: ScanLog[]; total: number }>;
}
