import { Pool } from 'pg';
const g = globalThis as any;
export const pool: Pool = (g.__pool ??= new Pool({ connectionString: process.env.DATABASE_URL, ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || '') ? false : { rejectUnauthorized: false }, max: 5 }));
export const q = (s: string, p?: any[]) => pool.query(s, p);
