import { DBAdapter } from './adapter';
import { MongoAdapter } from './adapters/mongodb';
import { SupabaseAdapter } from './adapters/supabase';

let adapter: DBAdapter;

const provider = process.env.DB_PROVIDER || 'mongodb';

if (provider === 'supabase') {
  adapter = new SupabaseAdapter();
} else {
  adapter = new MongoAdapter();
}

export const db = adapter;
