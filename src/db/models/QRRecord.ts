import mongoose, { Schema, Document } from 'mongoose';
import { QRRecord, ScanLog } from '../../types';

export interface IQRRecordDocument extends Omit<QRRecord, 'id' | '_id'>, Document {}

const scanLogSchema = new Schema<ScanLog>({
  scannedAt: { type: Date, required: true },
  ipAddress: { type: String, required: true },
  userAgent: { type: String, required: true },
}, { _id: false });

const qrRecordSchema = new Schema<IQRRecordDocument>({
  uniqueCode: { type: String, required: true, unique: true, index: true },
  originalUrl: { type: String, required: true },
  trackingUrl: { type: String, required: true },
  label: { type: String, default: '' },
  dotShape: { type: String, default: 'square' },
  eyeOuterShape: { type: String, default: 'square' },
  eyeInnerShape: { type: String, default: 'square' },
  fgColor: { type: String, default: '#000000' },
  bgColor: { type: String, default: '#ffffff' },
  overallShape: { type: String, default: 'square' },
  errorCorrection: { type: String, default: 'H' },
  logoUrl: { type: String, default: null },
  sizePixels: { type: Number, default: 512 },
  imageStoragePath: { type: String, required: true },
  scanCount: { type: Number, default: 0 },
  scanLogs: { type: [scanLogSchema], default: [] },
  createdBy: { type: String, default: null },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

// Prevent mongoose from compiling the model multiple times in dev
export const QRRecordModel = mongoose.models.QRRecord || mongoose.model<IQRRecordDocument>('QRRecord', qrRecordSchema);
