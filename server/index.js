import 'dotenv/config';
import {pool,migrate} from './db.js';
import {createApp} from './app.js';
if(!process.env.DATABASE_URL) {console.error('Set DATABASE_URL in .env');process.exit(1);}
try {
  await migrate();
  const app=createApp(pool,{secret:process.env.JWT_SECRET});
  const server=app.listen(Number(process.env.PORT||3001),'127.0.0.1',()=>console.log('Sweety API ready'));
  process.on('SIGINT',()=>server.close(()=>pool.end()));
} catch(e){console.error('Startup failed:',e.message);await pool.end();process.exit(1);}
