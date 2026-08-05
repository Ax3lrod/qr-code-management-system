import { DBAdapter, UpdateQRDto } from '../adapter';

import { QRRecord, ScanLog, QRListFilters } from '../../types';
import { createClient } from '@supabase/supabase-js';

const getSupabase = () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    throw new Error('Supabase environment variables missing');
  }
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
};

export class SupabaseAdapter implements DBAdapter {
  async createQR(data: Omit<QRRecord, 'id' | '_id' | 'createdAt' | 'updatedAt'>): Promise<QRRecord> {
    const supabase = getSupabase();
    const { data: record, error } = await supabase.from('qr_records').insert(data).select().single();
    if (error) throw error;
    return record as QRRecord;
  }

  async getQRByCode(uniqueCode: string): Promise<QRRecord | null> {
    const supabase = getSupabase();
    const { data: record, error } = await supabase
      .from('qr_records').select('*').eq('uniqueCode', uniqueCode).single();
    if (error && error.code !== 'PGRST116') throw error;
    return (record as QRRecord) || null;
  }

  async updateQR(uniqueCode: string, data: UpdateQRDto): Promise<QRRecord | null> {
    const supabase = getSupabase();
    const { data: updated, error } = await supabase
      .from('qr_records')
      .update({ ...data, updatedAt: new Date().toISOString() })
      .eq('uniqueCode', uniqueCode)
      .select()
      .single();
    if (error) throw error;
    return (updated as QRRecord) || null;
  }

  async deleteQR(uniqueCode: string): Promise<void> {
    const supabase = getSupabase();
    await supabase.from('qr_records').delete().eq('uniqueCode', uniqueCode);
  }

  async incrementScan(uniqueCode: string, log: ScanLog): Promise<void> {
    const supabase = getSupabase();
    // Atomic increment via RPC would be ideal; this is a simple non-race-safe version for the assessment.
    const { data: record } = await supabase
      .from('qr_records').select('scanCount, scanLogs').eq('uniqueCode', uniqueCode).single();
    if (record) {
      await supabase.from('qr_records').update({
        scanCount: record.scanCount + 1,
        scanLogs: [...(record.scanLogs || []), log],
      }).eq('uniqueCode', uniqueCode);
    }
  }

  async listQRs(
    page: number,
    limit: number,
    filters: QRListFilters = {}
  ): Promise<{ data: QRRecord[]; total: number }> {
    const supabase = getSupabase();
    const skip = (page - 1) * limit;

    let query = supabase.from('qr_records').select('*', { count: 'exact' });

    if (filters.label)     query = query.ilike('label', `%${filters.label}%`);
    if (filters.isActive !== undefined) query = query.eq('isActive', filters.isActive === 'true');
    if (filters.dateFrom)  query = query.gte('createdAt', filters.dateFrom);
    if (filters.dateTo)    query = query.lte('createdAt', filters.dateTo);

    const { data, error, count } = await query
      .order('createdAt', { ascending: false })
      .range(skip, skip + limit - 1);

    if (error) throw error;
    return { data: data as QRRecord[], total: count ?? 0 };
  }

  async deactivateQR(uniqueCode: string): Promise<void> {
    const supabase = getSupabase();
    await supabase.from('qr_records').update({ isActive: false }).eq('uniqueCode', uniqueCode);
  }

  async activateQR(uniqueCode: string): Promise<void> {
    const supabase = getSupabase();
    await supabase.from('qr_records').update({ isActive: true }).eq('uniqueCode', uniqueCode);
  }

  async getScanLogs(
    uniqueCode: string,
    page: number,
    limit: number
  ): Promise<{ data: ScanLog[]; total: number }> {
    const supabase = getSupabase();
    const { data: record } = await supabase
      .from('qr_records').select('scanLogs').eq('uniqueCode', uniqueCode).single();
    if (!record?.scanLogs) return { data: [], total: 0 };

    const logs = record.scanLogs as ScanLog[];
    const sorted = [...logs].sort(
      (a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime()
    );
    const skip = (page - 1) * limit;
    return { data: sorted.slice(skip, skip + limit), total: sorted.length };
  }
}
