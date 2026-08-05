import mongoose from 'mongoose';
import { DBAdapter, UpdateQRDto } from '../adapter';
import { QRRecordModel } from '../models/QRRecord';
import { QRRecord, ScanLog, QRListFilters } from '../../types';


let isConnected = false;

export const connectMongo = async () => {
  if (isConnected) return;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing');
  await mongoose.connect(process.env.MONGODB_URI);
  isConnected = true;
};

export class MongoAdapter implements DBAdapter {
  async createQR(data: Omit<QRRecord, 'id' | '_id' | 'createdAt' | 'updatedAt'>): Promise<QRRecord> {
    await connectMongo();
    const newRecord = await QRRecordModel.create(data);
    return newRecord.toJSON() as unknown as QRRecord;
  }

  async getQRByCode(uniqueCode: string): Promise<QRRecord | null> {
    await connectMongo();
    const record = await QRRecordModel.findOne({ uniqueCode }).lean();
    return record as unknown as QRRecord | null;
  }

  async updateQR(uniqueCode: string, data: UpdateQRDto): Promise<QRRecord | null> {
    await connectMongo();
    const updated = await QRRecordModel.findOneAndUpdate(
      { uniqueCode },
      { $set: { ...data, updatedAt: new Date() } },
      { new: true, lean: true }
    );
    return updated as unknown as QRRecord | null;
  }

  async deleteQR(uniqueCode: string): Promise<void> {
    await connectMongo();
    await QRRecordModel.deleteOne({ uniqueCode });
  }

  async incrementScan(uniqueCode: string, log: ScanLog): Promise<void> {
    await connectMongo();
    await QRRecordModel.updateOne(
      { uniqueCode },
      {
        $inc: { scanCount: 1 },
        $push: { scanLogs: log },
      }
    );
  }

  async listQRs(
    page: number,
    limit: number,
    filters: QRListFilters = {}
  ): Promise<{ data: QRRecord[]; total: number }> {
    await connectMongo();
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};

    if (filters.label) {
      query.label = { $regex: filters.label, $options: 'i' };
    }
    if (filters.isActive !== undefined) {
      query.isActive = filters.isActive === 'true';
    }
    // Date range filtering on createdAt
    if (filters.dateFrom || filters.dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (filters.dateFrom) dateFilter.$gte = new Date(filters.dateFrom);
      if (filters.dateTo)   dateFilter.$lte = new Date(filters.dateTo);
      query.createdAt = dateFilter;
    }

    const [data, total] = await Promise.all([
      QRRecordModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      QRRecordModel.countDocuments(query),
    ]);

    return { data: data as unknown as QRRecord[], total };
  }

  async deactivateQR(uniqueCode: string): Promise<void> {
    await connectMongo();
    await QRRecordModel.updateOne({ uniqueCode }, { isActive: false });
  }

  async activateQR(uniqueCode: string): Promise<void> {
    await connectMongo();
    await QRRecordModel.updateOne({ uniqueCode }, { isActive: true });
  }

  async getScanLogs(
    uniqueCode: string,
    page: number,
    limit: number
  ): Promise<{ data: ScanLog[]; total: number }> {
    await connectMongo();
    const record = await QRRecordModel.findOne({ uniqueCode }, { scanLogs: 1 }).lean();
    if (!record) return { data: [], total: 0 };

    const allLogs = (record.scanLogs ?? []) as ScanLog[];
    const total = allLogs.length;

    // Most-recent first
    const sorted = [...allLogs].sort(
      (a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime()
    );
    const skip = (page - 1) * limit;
    return { data: sorted.slice(skip, skip + limit), total };
  }
}
