import 'dotenv/config';
import bcrypt from 'bcryptjs';
import {pool,migrate} from './db.js';
import {todayUTC} from './domain.js';
if(!process.env.DATABASE_URL)throw new Error('Set DATABASE_URL');
try {
 await migrate();
 const hash=await bcrypt.hash('demo-password',12);
 const result=await pool.query("INSERT INTO users(name,email,password_hash) VALUES('Demo User','demo@example.com',$1) ON CONFLICT(email) DO NOTHING RETURNING id",[hash]);
 if(!result.rows.length){console.log('Demo account already exists; no records changed.');}
 else {
 const id=result.rows[0].id; const today=todayUTC();
 const prev=new Date(today+'T00:00:00Z');prev.setUTCDate(0);
 for(const [date,slot,val] of [[today,'fasting',100],[today,'lunch',120],[prev.toISOString().slice(0,10),'fasting',110]])await pool.query('INSERT INTO readings(user_id,reading_date,slot,value) VALUES($1,$2,$3,$4)',[id,date,slot,val]);
 console.log('Synthetic demo ready: demo@example.com / demo-password');
 }
}finally{await pool.end();}
