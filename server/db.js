import 'dotenv/config';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
export const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
export async function migrate(db=pool) { const sql=await readFile(new URL('./schema.sql',import.meta.url),'utf8'); await db.query(sql); }
