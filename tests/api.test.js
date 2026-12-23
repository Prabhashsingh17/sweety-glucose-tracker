import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import request from 'supertest';
import {createApp} from '../server/app.js';

let db,app,A,B,aId;
const date='2026-12-23';
const reading={date,slot:'fasting',value:100};
function req(method,path,token,body){const r=request(app)[method]('/api'+path);if(token)r.set('Authorization','Bearer '+token);return body===undefined?r:r.send(body);}
before(async()=>{
 db=new PGlite();
 await db.exec(await readFile(new URL('../server/schema.sql',import.meta.url),'utf8'));
 app=createApp(db,{secret:'test-only-secret-32-characters-long',today:()=>date,authLimit:100});
});
after(async()=>{await db?.close()});
test('signup persists hashed password, no hash exposed, duplicate email blocked',async()=>{
 let r=await req('post','/auth/signup',null,{name:'Alice',email:'ALICE@example.com',password:'alice-password'});assert.equal(r.status,201);A=r.body.token;assert.ok(A);assert.equal(r.body.user.email,'alice@example.com');assert.ok(!r.body.user.password_hash);
 const {rows}=await db.query('SELECT password_hash FROM users WHERE email=$1',['alice@example.com']);assert.match(rows[0].password_hash,/^\$2/);assert.notEqual(rows[0].password_hash,'alice-password');
 assert.equal((await req('post','/auth/signup',null,{name:'Alice',email:'alice@example.com',password:'alice-password'})).status,409);
 r=await req('post','/auth/signup',null,{name:'Bob',email:'bob@example.com',password:'bob-password'});assert.equal(r.status,201);B=r.body.token;
});
test('login validates password and signs in',async()=>{
 assert.equal((await req('post','/auth/login',null,{email:'alice@example.com',password:'not-the-password'})).status,401);
 const r=await req('post','/auth/login',null,{email:'alice@example.com',password:'alice-password'});assert.equal(r.status,200);assert.ok(r.body.token);
});
test('unauthenticated requests denied',async()=>{for(const path of ['/readings','/reports?type=daily&date='+date])assert.equal((await req('get',path)).status,401);});
test('valid reading and duplicate slot rejection',async()=>{
 let r=await req('post','/readings',A,reading);assert.equal(r.status,201);aId=r.body.id;assert.equal(r.body.date,date);assert.equal((await req('post','/readings',A,reading)).status,409);
 assert.equal((await req('post','/readings',A,{...reading,slot:'lunch',value:120})).status,201);
});
test('invalid values, future date, unknown slot rejected',async()=>{
 for(const data of [{...reading,value:39},{...reading,value:600.1},{...reading,value:null},{...reading,date:'2026-12-24'},{...reading,slot:'other'}])assert.equal((await req('post','/readings',A,data)).status,400);
});
test('daily report count, min, max, mean and details',async()=>{
 const r=await req('get','/reports?type=daily&date='+date,A);assert.equal(r.status,200);assert.deepEqual([r.body.count,r.body.lowest,r.body.highest,r.body.average],[2,100,120,110]);assert.equal(r.body.readings.length,2);
});
test('other user cannot view/edit/delete another user records',async()=>{
 assert.deepEqual((await req('get','/readings',B)).body,[]);
 const r=await req('get','/reports?type=daily&date='+date,B);assert.equal(r.body.count,0);assert.equal(r.body.average,null);
 assert.equal((await req('put','/readings/'+aId,B,{...reading,value:140})).status,404);
 assert.equal((await req('delete','/readings/'+aId,B)).status,404);
 assert.equal((await req('post','/readings',B,{...reading,value:90})).status,201);
 assert.equal((await req('get','/readings',A)).body.length,2);
});
test('update validates uniqueness, edits own record',async()=>{
 assert.equal((await req('put','/readings/'+aId,A,{...reading,slot:'lunch',value:140})).status,409);
 let r=await req('put','/readings/'+aId,A,{...reading,value:140});assert.equal(r.status,200);assert.equal(r.body.value,140);
 r=await req('get','/reports?type=daily&date='+date,A);assert.equal(r.body.average,130);
});
test('maximum 4 slots enforced through uniqueness and enumeration',async()=>{
 for(const slot of ['breakfast','dinner'])assert.equal((await req('post','/readings',A,{...reading,slot})).status,201);
 assert.equal((await req('post','/readings',A,reading)).status,409);
 assert.equal((await req('get','/readings',A)).body.length,4);
});
test('reports use selected date, complete prior month, and no future data',async()=>{
 for(const d of ['2026-10-31','2026-11-01','2026-11-30','2026-12-01','2026-12-15','2026-12-16'])assert.equal((await req('post','/readings',A,{...reading,date:d})).status,201);
 let r=await req('get','/reports?type=month-to-date&date=2026-12-15',A);assert.deepEqual([r.body.from,r.body.to,r.body.count],['2026-12-01','2026-12-15',2]);
 r=await req('get','/reports?type=previous-month&date=2026-12-15',A);assert.deepEqual([r.body.from,r.body.to,r.body.count],['2026-11-01','2026-11-30',2]);
 r=await req('get','/reports?type=previous-month&date=2026-01-15',A);assert.deepEqual([r.body.from,r.body.to,r.body.count,r.body.average],['2025-12-01','2025-12-31',0,null]);
});
test('owner deletion takes effect',async()=>{
 assert.equal((await req('delete','/readings/'+aId,A)).status,204);
 assert.equal((await req('delete','/readings/'+aId,A)).status,404);
 const r=await req('get','/reports?type=daily&date='+date,A);assert.equal(r.body.count,3);
});
