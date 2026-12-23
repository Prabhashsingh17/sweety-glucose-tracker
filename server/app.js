import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import { readingError, reportRange, validDate, todayUTC, slotNames } from './domain.js';

export function createApp(db, {secret, today=todayUTC, authLimit=30}={}) {
  if (!secret || secret.length<32) throw new Error('JWT_SECRET must be at least 32 characters');
  const app=express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({limit:'16kb'}));
  const error=(res,code,message)=>res.status(code).json({error:message});
  const authThrottle=rateLimit({windowMs:15*60*1000,limit:authLimit,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many attempts. Please try again later.'}});
  const auth=(req,res,next)=>{
    const token=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    try {
      if(!token) throw new Error();
      const payload=jwt.verify(token,secret,{algorithms:['HS256']});
      if(!Number.isInteger(payload.id)) throw new Error();
      req.userId=payload.id; next();
    } catch { return error(res,401,'Please sign in.'); }
  };
  const credentials=(b)=>{
    const email=typeof b?.email==='string'?b.email.trim().toLowerCase():'';
    const password=b?.password;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72) return null;
    return {email,password};
  };
  function tokenFor(user) {
    return jwt.sign({id:user.id},secret,{algorithm:'HS256',expiresIn:'2h'});
  }
  app.get('/api/health', async(req,res)=>{await db.query('SELECT 1');res.json({status:'ok'});});
  app.post('/api/auth/signup',authThrottle,async(req,res)=>{
    const c=credentials(req.body); const name=typeof req.body?.name==='string'?req.body.name.trim():'';
    if(!c||!name||name.length>100) return error(res,400,'Enter a valid name, email and password (8–72 bytes).');
    try {
      const hash=await bcrypt.hash(c.password,12);
      const {rows:[user]}=await db.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email',[name,c.email,hash]);
      res.status(201).json({user,token:tokenFor(user)});
    } catch(e){if(e.code==='23505')return error(res,409,'Email already registered.');throw e;}
  });
  app.post('/api/auth/login',authThrottle,async(req,res)=>{
    const c=credentials(req.body);if(!c)return error(res,400,'Enter a valid email and password.');
    const {rows:[user]}=await db.query('SELECT id,name,email,password_hash FROM users WHERE email=$1',[c.email]);
    if(!user||!await bcrypt.compare(c.password,user.password_hash))return error(res,401,'Invalid email or password.');
    const {password_hash,...safe}=user;res.json({user:safe,token:tokenFor(safe)});
  });
  app.use('/api/readings',auth);
  app.use('/api/reports',auth);
  const columns="id, to_char(reading_date,'YYYY-MM-DD') AS date, slot, value";
  const ordering="reading_date DESC, CASE slot WHEN 'fasting' THEN 1 WHEN 'breakfast' THEN 2 WHEN 'lunch' THEN 3 ELSE 4 END";
  function duplicate(res,slot){return error(res,409,`You already have an ${slotNames[slot]} reading for this date.`);}
  app.get('/api/readings',async(req,res)=>{
    const {rows}=await db.query(`SELECT ${columns} FROM readings WHERE user_id=$1 ORDER BY ${ordering}`,[req.userId]);res.json(rows);
  });
  app.post('/api/readings',async(req,res)=>{
    const issue=readingError(req.body,today()); if(issue)return error(res,400,issue);
    const {date,slot,value}=req.body;
    try {
      const {rows:[row]}=await db.query(`INSERT INTO readings(user_id,reading_date,slot,value) VALUES($1,$2,$3,$4) RETURNING ${columns}`,[req.userId,date,slot,value]);
      res.status(201).json(row);
    } catch(e){if(e.code==='23505')return duplicate(res,slot);throw e;}
  });
  function idFrom(req){const n=Number(req.params.id);return /^\d+$/.test(req.params.id)&&Number.isSafeInteger(n)&&n>0&&n<=2147483647?n:null;}
  app.put('/api/readings/:id',async(req,res)=>{
    const id=idFrom(req);if(!id)return error(res,400,'Invalid reading ID.');
    const issue=readingError(req.body,today());if(issue)return error(res,400,issue);
    const {date,slot,value}=req.body;
    try {
      const {rows:[row]}=await db.query(`UPDATE readings SET reading_date=$1,slot=$2,value=$3 WHERE id=$4 AND user_id=$5 RETURNING ${columns}`,[date,slot,value,id,req.userId]);
      if(!row)return error(res,404,'Reading not found.');res.json(row);
    }catch(e){if(e.code==='23505')return duplicate(res,slot);throw e;}
  });
  app.delete('/api/readings/:id',async(req,res)=>{
    const id=idFrom(req);if(!id)return error(res,400,'Invalid reading ID.');
    const {rows}=await db.query('DELETE FROM readings WHERE id=$1 AND user_id=$2 RETURNING id',[id,req.userId]);
    if(!rows.length)return error(res,404,'Reading not found.');res.status(204).end();
  });
  app.get('/api/reports',async(req,res)=>{
    const {type,date}=req.query;
    if(!validDate(date)||date>today()||!['daily','month-to-date','previous-month'].includes(type)||date<'0002-01-01')return error(res,400,'Choose a valid date and report.');
    const [from,to]=reportRange(type,date);
    const {rows}=await db.query(`SELECT ${columns} FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3 ORDER BY ${ordering}`,[req.userId,from,to]);
    const values=rows.map(r=>r.value); const count=values.length;
    res.json({type,from,to,count,highest:count?values.reduce((a,b)=>Math.max(a,b)):null,lowest:count?values.reduce((a,b)=>Math.min(a,b)):null,average:count?Number((values.reduce((a,b)=>a+b,0)/count).toFixed(1)):null,readings:type==='daily'?rows:undefined});
  });
  app.use((req,res)=>error(res,404,'Endpoint not found.'));
  app.use((e,req,res,next)=>{if(e.status===400||e instanceof SyntaxError)return error(res,400,'Invalid request.');if(e.status===413)return error(res,413,'Request is too large.');console.error('Server error:',e.code||e.name);return error(res,500,'Something went wrong.');});
  return app;
}
