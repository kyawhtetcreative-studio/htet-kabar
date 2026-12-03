require('dotenv').config();

const express=require('express');
const path=require('node:path');
const bcrypt=require('bcryptjs');
const jwt=require('jsonwebtoken');
const {Pool}=require('pg');
const helmet=require('helmet');
const {rateLimit}=require('express-rate-limit');
const {OAuth2Client}=require('google-auth-library');
const googleTokenClient=new OAuth2Client();
const crypto=require('node:crypto');

const app=express();
// Render terminates TLS at its trusted reverse proxy; honor one proxy hop for secure cookies and rate limiting.
app.set('trust proxy',1);
const PORT=Number(process.env.PORT||3000);
const SECRET=process.env.JWT_SECRET;
function databaseSslOptions(databaseUrl){
 if(!databaseUrl)return undefined;
 const url=databaseUrl.toLowerCase();
 const requiresSsl=url.includes('sslmode=require')||url.includes('sslmode=no-verify')||url.includes('supabase.co')||url.includes('neon.tech')||url.includes('render.com');
 return requiresSsl?{rejectUnauthorized:false}:undefined;
}
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:databaseSslOptions(process.env.DATABASE_URL)});
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'2mb'}));
app.use(express.static(path.join(__dirname,'public')));
app.use((req,res,next)=>{req.cookies={};for(const item of (req.headers.cookie||'').split(';')){const [k,...v]=item.trim().split('=');if(k)req.cookies[k]=decodeURIComponent(v.join('='));}next();});
const loginLimit=rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:true,legacyHeaders:false,message:{error:'Login ကြိုးစားမှုများလွန်းပါသည်။ ၁၅ မိနစ်အကြာ ပြန်ကြိုးစားပါ။'}});
const orderTrackLimit=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:true,legacyHeaders:false,message:{error:'Order စစ်ဆေးမှုများလွန်းပါသည်။ ၁၅ မိနစ်အကြာ ပြန်ကြိုးစားပါ။'}});
const seed=[
{name:'ဂရပ်ဖစ်ဒီဇိုင်း',slug:'graphic-design',icon:'✦',description:'Logo၊ Poster၊ Banner၊ Social Media Design၊ Branding နှင့် ကြော်ငြာဒီဇိုင်းများ။',packages:[{name:'Basic Design',price:25000,description:'ဒီဇိုင်းတစ်ခု၊ ပြင်ဆင်မှု ၂ ကြိမ်'},{name:'Standard Design',price:50000,description:'ဒီဇိုင်း ၂ မျိုး၊ ပြင်ဆင်မှု ၃ ကြိမ်'},{name:'Premium Design',price:100000,description:'Premium creative နှင့် source file'}]},
{name:'Telegram ဝန်ဆောင်မှု',slug:'telegram-service',icon:'✈',description:'Telegram setup၊ channel/group စီမံမှုနှင့် အသုံးပြုမှုအကူအညီ။',packages:[{name:'Basic Support',price:15000,description:'အခြေခံ setup အကူအညီ'},{name:'Channel Setup',price:30000,description:'Channel setup နှင့် အခြေခံပြင်ဆင်မှု'}]},
{name:'AI Prompt & Image',slug:'ai-prompt-image',icon:'✧',description:'AI Prompt၊ image concept၊ creative workflow နှင့် AI image အကူအညီ။',packages:[{name:'Prompt Pack',price:20000,description:'Prompt ၅ ခု'},{name:'Creative Image Pack',price:50000,description:'Concept နှင့် image output ၅ ခု'}]},
{name:'Software ဝယ်ယူရေး',slug:'software-purchase',icon:'▣',description:'Software ရွေးချယ်မှု၊ ဝယ်ယူရေးနှင့် license အကူအညီ။',packages:[{name:'Purchase Assistance',price:10000,description:'ရွေးချယ်မှုနှင့် ဝယ်ယူရေး အကူအညီ'}]},
{name:'Social Media Ads',slug:'social-media-ads',icon:'↗',description:'Facebook/Instagram ကြော်ငြာ campaign setup နှင့် စီမံမှု။',packages:[{name:'Campaign Setup',price:30000,description:'Campaign setup ဝန်ဆောင်ခ (Ad budget မပါ)'},{name:'Campaign Management',price:75000,description:'Campaign စီမံမှုဝန်ဆောင်ခ (Ad budget မပါ)'}]},
{name:'Boost Service',slug:'boost-service',icon:'◎',description:'Social media post promotion နှင့် boost စီမံမှု။',packages:[{name:'Promotion Setup',price:15000,description:'Setup ဝန်ဆောင်ခ (ကြော်ငြာဘတ်ဂျက် မပါ)'},{name:'Custom Boost',price:30000,description:'Custom promotion (ကြော်ငြာဘတ်ဂျက် မပါ)'}]},
{name:'အခြား IT ဝန်ဆောင်မှု',slug:'other-it-services',icon:'⌘',description:'Computer၊ Software၊ Internet နှင့် နည်းပညာပြဿနာများ အကူအညီ။',packages:[{name:'IT Consultation',price:15000,description:'အခြေခံ IT အကြံပေးဝန်ဆောင်မှု'},{name:'Technical Support',price:30000,description:'နည်းပညာပြဿနာ စစ်ဆေး/ဖြေရှင်း'}]},
{name:'Computer သင်တန်း',slug:'computer-training',icon:'▤',description:'Computer အခြေခံ၊ Graphic Design နှင့် Digital Skill သင်တန်းများ။',packages:[{name:'Basic Computer',price:50000,description:'သင်တန်းကြေး'},{name:'Graphic Design Starter',price:100000,description:'အခြေခံ Graphic Design သင်တန်း'}]}];
async function initialize(){
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL environment variable is required');
 if(!SECRET||SECRET.length<32)throw Error('JWT_SECRET must be set and at least 32 characters');
 if(process.env.ADMIN_PASSWORD&&process.env.ADMIN_PASSWORD.length<12)throw Error('ADMIN_PASSWORD must be at least 12 characters');
 await pool.query(`CREATE TABLE IF NOT EXISTS admins(id SERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS services(id SERIAL PRIMARY KEY,name TEXT NOT NULL,slug TEXT UNIQUE NOT NULL,icon TEXT DEFAULT '✦',description TEXT NOT NULL,active BOOLEAN NOT NULL DEFAULT true,packages JSONB NOT NULL DEFAULT '[]',created_at TIMESTAMPTZ NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS site_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS customers(id SERIAL PRIMARY KEY,provider TEXT NOT NULL,provider_id TEXT NOT NULL,email TEXT,name TEXT,avatar_url TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),last_login_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(provider,provider_id));`);
 const n=Number((await pool.query('SELECT COUNT(*) FROM services')).rows[0].count);
 if(!n)for(const s of seed)await pool.query('INSERT INTO services(name,slug,icon,description,packages) VALUES($1,$2,$3,$4,$5)',[s.name,s.slug,s.icon,s.description,JSON.stringify(s.packages)]);
 if(process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){const hash=await bcrypt.hash(process.env.ADMIN_PASSWORD,12);await pool.query('INSERT INTO admins(email,password_hash) VALUES($1,$2) ON CONFLICT(email) DO NOTHING',[process.env.ADMIN_EMAIL.toLowerCase(),hash]);}
}
app.get('/api/site-settings',async(req,res)=>{try{const rows=(await pool.query("SELECT key,value FROM site_settings WHERE key IN ('brand_name','logo_url','announcement','post_title','post_body','post_image_url')")).rows;res.json(Object.fromEntries(rows.map(x=>[x.key,x.value])));}catch{res.json({});}});
app.get('/api/admin/site-settings',requireAdmin,async(req,res)=>{try{const rows=(await pool.query('SELECT key,value FROM site_settings')).rows;res.json(Object.fromEntries(rows.map(x=>[x.key,x.value])));}catch{res.status(500).json({error:'Site settings မရပါ။'});}});
app.put('/api/admin/site-settings',requireAdmin,sameOrigin,async(req,res)=>{const keys=['brand_name','logo_url','announcement','post_title','post_body','post_image_url'];const values=req.body||{};for(const k of keys){const v=String(values[k]||'');if(v.length>(['logo_url','post_image_url'].includes(k)?1400000:k==='post_body'?5000:k==='announcement'?1000:500))return res.status(400).json({error:'စာသားအရှည်ကန့်သတ်ချက် ကျော်နေပါသည်။'});if(['logo_url','post_image_url'].includes(k)&&v&&!(/^https:\/\//i.test(v)||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(v)))return res.status(400).json({error:'ပုံ URL သည် HTTPS သို့မဟုတ် PNG/JPG/WebP Upload ဖြစ်ရပါမည်။'});if(['logo_url','post_image_url'].includes(k)&&v.startsWith('data:')&&v.length>1400000)return res.status(400).json({error:'ပုံအရွယ်အစား 1MB ထက်နည်းရပါမည်။'});}try{for(const k of keys)await pool.query('INSERT INTO site_settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',[k,String(values[k]||'')]);res.json({ok:true});}catch{res.status(500).json({error:'Settings သိမ်းဆည်းမရပါ။'});}});
function requireAdmin(req,res,next){const token=req.cookies.hk_admin;if(!token)return res.status(401).json({error:'Admin login ဝင်ရန်လိုအပ်ပါသည်။'});try{req.admin=jwt.verify(token,SECRET);next();}catch{return res.status(401).json({error:'Login session သက်တမ်းကုန်ပါပြီ။'});}}
function sameOrigin(req,res,next){const origin=req.get('origin');if(!origin)return res.status(403).json({error:'Origin header လိုအပ်ပါသည်။'});const host=req.get('host');try{if(new URL(origin).host!==host)return res.status(403).json({error:'Cross-origin request ပိတ်ထားပါသည်။'});}catch{return res.status(403).json({error:'Origin မမှန်ပါ။'});}next();}
function publicService(s){return {...s,packages:typeof s.packages==='string'?JSON.parse(s.packages):s.packages};}

// Customer Google OAuth (credentials are supplied only through deployment environment variables)
const customerAuthLimit=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:true,legacyHeaders:false});
function cookieOpts(maxAge){return `HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${process.env.NODE_ENV==='production'?'; Secure':''}`;}
app.get('/auth/google/start',customerAuthLimit,(req,res)=>{
 if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET||!process.env.GOOGLE_REDIRECT_URI)return res.status(503).send('Google Login ကို Admin က OAuth Credentials ထည့်ပြီးမှ ဖွင့်နိုင်ပါမည်။');
 const state=require('node:crypto').randomBytes(24).toString('hex');
 res.setHeader('Set-Cookie',`hk_oauth_state=${state}; ${cookieOpts(600)}`);
 const params=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID,redirect_uri:process.env.GOOGLE_REDIRECT_URI,response_type:'code',scope:'openid email profile',state,prompt:'select_account'});
 res.redirect('https://accounts.google.com/o/oauth2/v2/auth?'+params.toString());
});
app.get('/auth/google/callback',customerAuthLimit,async(req,res)=>{
 const state=String(req.query.state||''),saved=req.cookies.hk_oauth_state||'',code=String(req.query.code||'');
 const cookieHeaders=[`hk_oauth_state=; ${cookieOpts(0)}`];
 if(!state||!saved||state!==saved||!code)return res.redirect('/?login=failed');
 try{
  const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:process.env.GOOGLE_CLIENT_ID,client_secret:process.env.GOOGLE_CLIENT_SECRET,redirect_uri:process.env.GOOGLE_REDIRECT_URI,grant_type:'authorization_code'})});
  if(!tokenResponse.ok)return res.redirect('/?login=failed');
  const tokens=await tokenResponse.json();
  const userResponse=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token}});
  if(!userResponse.ok)return res.redirect('/?login=failed');
  const profile=await userResponse.json();
  if(!profile.sub||!profile.email||profile.email_verified!==true)return res.redirect('/?login=failed');
  const customer=(await pool.query('INSERT INTO customers(provider,provider_id,email,name,avatar_url) VALUES($1,$2,$3,$4,$5) ON CONFLICT(provider,provider_id) DO UPDATE SET email=EXCLUDED.email,name=EXCLUDED.name,avatar_url=EXCLUDED.avatar_url,last_login_at=now() RETURNING id,provider,email,name,avatar_url',[ 'google',String(profile.sub),String(profile.email).toLowerCase(),String(profile.name||''),String(profile.picture||'')])).rows[0];
  const token=jwt.sign({customerId:customer.id,provider:customer.provider,email:customer.email},SECRET,{expiresIn:'7d'});
  cookieHeaders.push(`hk_customer=${encodeURIComponent(token)}; ${cookieOpts(604800)}`);res.setHeader('Set-Cookie',cookieHeaders);
  res.redirect('/?login=success');
 }catch(e){res.redirect('/?login=failed');}
});
function requireCustomer(req,res,next){const token=req.cookies.hk_customer;if(!token)return res.status(401).json({error:'Customer login ဝင်ရန်လိုအပ်ပါသည်။'});try{req.customer=jwt.verify(token,SECRET);next();}catch{return res.status(401).json({error:'Customer session သက်တမ်းကုန်ပါပြီ။'});}}
app.get('/api/customer/me',requireCustomer,async(req,res)=>{try{const c=(await pool.query('SELECT id,provider,email,name,avatar_url FROM customers WHERE id=$1',[req.customer.customerId])).rows[0];if(!c)return res.status(401).json({error:'Customer account မတွေ့ပါ။'});res.setHeader('Cache-Control','no-store');res.json(c);}catch{res.status(500).json({error:'Customer account ရယူမရပါ။'});}});
app.post('/api/customer/logout',sameOrigin,(req,res)=>{res.setHeader('Set-Cookie',`hk_customer=; ${cookieOpts(0)}`);res.setHeader('Cache-Control','no-store');res.json({ok:true});});

app.get('/api/health',async(req,res)=>{try{await pool.query('SELECT 1');res.json({ok:true,app:'HTET KABAR',stage:'backend-foundation',database:'connected'});}catch(e){console.error('Health check database error:',e.message);res.status(503).json({ok:false,app:'HTET KABAR',stage:'backend-foundation',database:'disconnected'});}});
app.get('/api/services',async(req,res)=>{try{const result=await pool.query('SELECT * FROM services WHERE active=true ORDER BY id');res.json(result.rows.map(publicService));}catch(e){console.error('GET /api/services failed:',e.message);res.status(500).json({error:'Service စာရင်းရယူ၍မရပါ။'});}});
app.post('/api/admin/login',sameOrigin,loginLimit,async(req,res)=>{try{const email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||'');if(!email||!password)return res.status(400).json({error:'Email နှင့် Password ဖြည့်ပါ။'});const admin=(await pool.query('SELECT * FROM admins WHERE lower(btrim(email))=$1',[email])).rows[0];if(!admin||!(await bcrypt.compare(password,admin.password_hash)))return res.status(401).json({error:'Email သို့မဟုတ် Password မှားနေပါသည်။'});const token=jwt.sign({adminId:admin.id,email:admin.email},SECRET,{expiresIn:'8h'});res.setHeader('Set-Cookie',`hk_admin=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.NODE_ENV==='production'?'; Secure':''}`);res.json({ok:true,email:admin.email});}catch(e){res.status(500).json({error:'Login လုပ်၍မရပါ။'});}});
app.post('/api/admin/logout',sameOrigin,(req,res)=>{res.setHeader('Set-Cookie',`hk_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${process.env.NODE_ENV==='production'?'; Secure':''}`);res.setHeader('Cache-Control','no-store');res.json({ok:true});});
app.get('/api/admin/me',requireAdmin,(req,res)=>res.json({ok:true,email:req.admin.email}));
app.get('/api/admin/services',requireAdmin,async(req,res)=>{try{res.json((await pool.query('SELECT * FROM services ORDER BY id')).rows.map(publicService));}catch{res.status(500).json({error:'Admin service list မရပါ။'});}});
app.post('/api/admin/services',requireAdmin,sameOrigin,async(req,res)=>{const {name,slug,icon,description,active,packages}=req.body||{};if(!name||!slug||!description||!Array.isArray(packages))return res.status(400).json({error:'အမည်၊ slug၊ ဖော်ပြချက်၊ package များ ဖြည့်ပါ။'});if(packages.some(p=>!p.name||!Number.isFinite(Number(p.price))||Number(p.price)<0))return res.status(400).json({error:'Package ဈေးနှုန်း မမှန်ပါ။'});try{const r=await pool.query('INSERT INTO services(name,slug,icon,description,active,packages) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[name.trim(),slug.trim(),icon||'✦',description.trim(),active!==false,JSON.stringify(packages)]);res.status(201).json(publicService(r.rows[0]));}catch{res.status(409).json({error:'Slug ထပ်နေခြင်း သို့မဟုတ် သိမ်းဆည်းမှု မအောင်မြင်ပါ။'});}});
app.put('/api/admin/services/:id',requireAdmin,sameOrigin,async(req,res)=>{const {name,slug,icon,description,active,packages}=req.body||{};if(!name||!slug||!description||!Array.isArray(packages)||packages.some(p=>!p.name||!Number.isFinite(Number(p.price))||Number(p.price)<0))return res.status(400).json({error:'Service အချက်အလက်နှင့် package ဈေးနှုန်းများ စစ်ဆေးပါ။'});try{const r=await pool.query('UPDATE services SET name=$1,slug=$2,icon=$3,description=$4,active=$5,packages=$6 WHERE id=$7 RETURNING *',[name.trim(),slug.trim(),icon||'✦',description.trim(),active!==false,JSON.stringify(packages),req.params.id]);if(!r.rows[0])return res.status(404).json({error:'Service မတွေ့ပါ။'});res.json(publicService(r.rows[0]));}catch{res.status(409).json({error:'Update မအောင်မြင်ပါ။ Slug ထပ်နေခြင်း ဖြစ်နိုင်ပါသည်။'});}});
app.delete('/api/admin/services/:id',requireAdmin,sameOrigin,async(req,res)=>{try{const r=await pool.query('UPDATE services SET active=false WHERE id=$1 RETURNING id',[req.params.id]);if(!r.rows[0])return res.status(404).json({error:'Service မတွေ့ပါ။'});res.json({ok:true});}catch{res.status(500).json({error:'Service ပိတ်၍မရပါ။'});}});

// Customer orders and manual payment review
async function ensureOrderTables(){
 await pool.query(`CREATE TABLE IF NOT EXISTS orders(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_code TEXT UNIQUE NOT NULL,
 customer_name TEXT NOT NULL, phone TEXT NOT NULL, contact TEXT, service_id INTEGER REFERENCES services(id),
 service_name TEXT NOT NULL, package_name TEXT NOT NULL, price NUMERIC(12,2) NOT NULL,
 brief TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
 payment_status TEXT NOT NULL DEFAULT 'unpaid', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS payments(
 id SERIAL PRIMARY KEY, order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 method TEXT NOT NULL, reference TEXT NOT NULL, amount NUMERIC(12,2) NOT NULL,
 paid_date DATE, paid_time TIME, reference_last6 TEXT, status TEXT NOT NULL DEFAULT 'pending', admin_note TEXT, submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(), reviewed_at TIMESTAMPTZ);
 ALTER TABLE payments ADD COLUMN IF NOT EXISTS paid_date DATE;
 ALTER TABLE payments ADD COLUMN IF NOT EXISTS paid_time TIME;
 ALTER TABLE payments ADD COLUMN IF NOT EXISTS reference_last6 TEXT;
`);
}
function validText(v,max){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=max;}
app.post('/api/orders',rateLimit({windowMs:60*60*1000,limit:8,standardHeaders:true,legacyHeaders:false}),sameOrigin,async(req,res)=>{
 const b=req.body||{};if(!validText(b.customerName,120)||!validText(b.phone,40)||!validText(b.serviceName,160)||!validText(b.packageName,160)||!validText(b.brief,3000))return res.status(400).json({error:'အမည်၊ ဖုန်း၊ ဝန်ဆောင်မှု၊ package နှင့် လိုအပ်ချက်ကို ဖြည့်ပါ။'});
 try{
  if(!b.serviceId)return res.status(400).json({error:'Service ရွေးချယ်ပါ။'});
  const service=(await pool.query('SELECT * FROM services WHERE id=$1 AND active=true',[b.serviceId])).rows[0];
  if(!service)return res.status(400).json({error:'Service မတွေ့ပါ။'});
  const packages=typeof service.packages==='string'?JSON.parse(service.packages):service.packages;
  const pkg=packages.find(p=>p.name===b.packageName);
  if(!pkg)return res.status(400).json({error:'Package မတွေ့ပါ။'});
  const price=Number(pkg.price);if(!Number.isFinite(price)||price<0)return res.status(400).json({error:'Package ဈေးနှုန်းမမှန်ပါ။'});
  const serviceName=service.name;
  const code='HK-'+require('node:crypto').randomBytes(4).toString('hex').toUpperCase();
  const row=(await pool.query('INSERT INTO orders(order_code,customer_name,phone,contact,service_id,service_name,package_name,price,brief) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING order_code,created_at,status,payment_status',[code,b.customerName.trim(),b.phone.trim(),String(b.contact||'').slice(0,150),service?.id||null,serviceName,b.packageName.trim(),price,b.brief.trim()])).rows[0];
  res.status(201).json({message:'Order တင်ပြီးပါပြီ။ Order Code ကို သိမ်းထားပါ။',...row});
 }catch(e){res.status(500).json({error:'Order သိမ်းဆည်းမှု မအောင်မြင်ပါ။'});}
});
app.post('/api/orders/:code/payment',rateLimit({windowMs:60*60*1000,limit:10,standardHeaders:true,legacyHeaders:false}),sameOrigin,async(req,res)=>{
 const b=req.body||{};if(!validText(b.phone,40)||!validText(b.method,80)||(typeof b.reference!=='string'||b.reference.length>160)||!validText(b.referenceLast6,6)||!/^[0-9]{6}$/.test(b.referenceLast6)||!validText(b.paidDate,10)||!validText(b.paidTime,5)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(b.paidDate)||!/^[0-9]{2}:[0-9]{2}$/.test(b.paidTime))return res.status(400).json({error:'ဖုန်း၊ Payment Method၊ ငွေလွှဲသည့် ရက်စွဲ/အချိန်နှင့် Transaction Reference မှန်ကန်စွာဖြည့်ပါ။'});
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const order=(await client.query('SELECT * FROM orders WHERE order_code=$1 AND phone=$2 FOR UPDATE',[req.params.code,b.phone.trim()])).rows[0];
  if(!order){await client.query('ROLLBACK');return res.status(404).json({error:'Order မတွေ့ပါ။'});}
  if(order.payment_status==='paid'){await client.query('ROLLBACK');return res.status(409).json({error:'Payment အတည်ပြုပြီးဖြစ်ပါသည်။'});}
  const pending=(await client.query("SELECT id FROM payments WHERE order_id=$1 AND status='pending' LIMIT 1",[order.id])).rows[0];
  if(pending){await client.query('ROLLBACK');return res.status(409).json({error:'Payment တင်ပြပြီး Admin စစ်ဆေးနေဆဲဖြစ်ပါသည်။'});}
  await client.query('INSERT INTO payments(order_id,method,reference,amount,paid_date,paid_time,reference_last6) VALUES($1,$2,$3,$4,$5,$6,$7)',[order.id,b.method.trim(),(b.reference||'').trim(),order.price,b.paidDate,b.paidTime,b.referenceLast6]);
  await client.query("UPDATE orders SET payment_status='submitted',updated_at=now() WHERE id=$1",[order.id]);
  await client.query('COMMIT');
  res.status(201).json({message:'Payment တင်ပြပြီးပါပြီ။ Admin စစ်ဆေးပြီး အတည်ပြုပါမည်။'});
 }catch(e){
  await client.query('ROLLBACK');
  res.status(500).json({error:'Payment တင်ပြမှု မအောင်မြင်ပါ။'});
 }finally{client.release();}
});
app.get('/api/orders/:code',orderTrackLimit,async(req,res)=>{const code=String(req.params.code||'').trim().toUpperCase(),phone=String(req.query.phone||'').trim();if(!/^HK-[A-F0-9]{8}$/.test(code))return res.status(400).json({error:'Order Code ပုံစံမမှန်ပါ။'});if(!validText(phone,40))return res.status(400).json({error:'Order စစ်ရန် ဖုန်းနံပါတ်လိုအပ်ပါသည်။'});try{const r=await pool.query('SELECT order_code,service_name,package_name,price,status,payment_status,created_at,updated_at FROM orders WHERE order_code=$1 AND phone=$2',[code,phone]);if(!r.rows[0])return res.status(404).json({error:'Order မတွေ့ပါ။'});res.json(r.rows[0]);}catch{res.status(500).json({error:'Order စစ်ဆေး၍မရပါ။'});}});
app.get('/api/admin/orders',requireAdmin,async(req,res)=>{try{res.json((await pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 500')).rows);}catch{res.status(500).json({error:'Order list ရယူ၍မရပါ။'});}});
app.get('/api/admin/payments',requireAdmin,async(req,res)=>{try{res.json((await pool.query('SELECT p.*,o.order_code,o.customer_name,o.phone FROM payments p JOIN orders o ON o.id=p.order_id ORDER BY p.submitted_at DESC LIMIT 500')).rows);}catch{res.status(500).json({error:'Payment list ရယူ၍မရပါ။'});}});
app.patch('/api/admin/orders/:id/status',requireAdmin,sameOrigin,async(req,res)=>{const allowed=['pending','reviewing','approved','rejected','completed'];if(!allowed.includes(req.body.status))return res.status(400).json({error:'Status မမှန်ပါ။'});try{const r=await pool.query('UPDATE orders SET status=$1,updated_at=now() WHERE id=$2 RETURNING *',[req.body.status,req.params.id]);if(!r.rows[0])return res.status(404).json({error:'Order မတွေ့ပါ။'});res.json(r.rows[0]);}catch{res.status(500).json({error:'Order status ပြင်ဆင်၍မရပါ။'});}});
app.patch('/api/admin/payments/:id/review',requireAdmin,sameOrigin,async(req,res)=>{
 if(!['approved','rejected'].includes(req.body.status))return res.status(400).json({error:'Payment review status မမှန်ပါ။'});
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const payment=(await client.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];
  if(!payment){await client.query('ROLLBACK');return res.status(404).json({error:'Payment မတွေ့ပါ။'});}
  if(payment.status!=='pending'){await client.query('ROLLBACK');return res.status(409).json({error:'Payment ကို အကြိမ်တစ်ကြိမ်သာ စစ်ဆေးနိုင်ပါသည်။'});}
  const result=(await client.query('UPDATE payments SET status=$1,admin_note=$2,reviewed_at=now() WHERE id=$3 AND status=\'pending\' RETURNING *',[req.body.status,String(req.body.note||'').slice(0,500),req.params.id])).rows[0];
  await client.query("UPDATE orders SET payment_status=$1,updated_at=now() WHERE id=$2",[req.body.status==='approved'?'paid':'rejected',payment.order_id]);
  await client.query('COMMIT');
  res.json(result);
 }catch{
  await client.query('ROLLBACK');
  res.status(500).json({error:'Payment review မအောင်မြင်ပါ။'});
 }finally{client.release();}
});

// Versioned customer API for native clients. Apply migration 003 before enabling mobile sessions.
const mobileAuthLimit=rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:true,legacyHeaders:false});
const mobileWriteLimit=rateLimit({windowMs:60*60*1000,limit:12,standardHeaders:true,legacyHeaders:false});
app.use('/api/v1',(req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
function hashRefreshToken(value){return crypto.createHash('sha256').update(value).digest('hex');}
function issueCustomerAccessToken(customer){
 return jwt.sign({customerId:customer.id,tokenType:'customer_access'},SECRET,{expiresIn:'15m',issuer:'htet-kabar-api'});
}
function requireMobileCustomer(req,res,next){
 const header=String(req.get('authorization')||'');
 const match=header.match(/^Bearer\s+(.+)$/i);
 if(!match)return res.status(401).json({error:{code:'AUTH_REQUIRED',message:'Customer login လိုအပ်ပါသည်။'}});
 try{
  const claims=jwt.verify(match[1],SECRET,{issuer:'htet-kabar-api'});
  if(claims.tokenType!=='customer_access'||!claims.customerId)throw new Error('Invalid customer token');
  req.mobileCustomer={customerId:claims.customerId};
  next();
 }catch{return res.status(401).json({error:{code:'INVALID_SESSION',message:'Login session သက်တမ်းကုန်ပါပြီ။'}});}
}
app.get('/api/v1/mobile-config',(req,res)=>{
 const googleServerClientId=String(process.env.GOOGLE_WEB_CLIENT_ID||process.env.GOOGLE_CLIENT_ID||'').trim()||null;
 res.json({apiVersion:1,googleServerClientId});
});
app.get('/api/v1/health',async(req,res)=>{
 try{await pool.query('SELECT 1');res.json({ok:true,app:'HTET KABAR',apiVersion:1,database:'connected'});}
 catch{res.status(503).json({ok:false,app:'HTET KABAR',apiVersion:1,database:'disconnected'});}
});
app.get('/api/v1/services',async(req,res)=>{
 try{const rows=await pool.query('SELECT * FROM services WHERE active=true ORDER BY id');res.json(rows.rows.map(publicService));}
 catch{res.status(500).json({error:{code:'CATALOG_UNAVAILABLE',message:'Service စာရင်းရယူ၍မရပါ။'}});}
});
app.get('/api/v1/site-settings',async(req,res)=>{
 try{
  const rows=(await pool.query("SELECT key,value FROM site_settings WHERE key IN ('brand_name','logo_url','announcement','post_title','post_body','post_image_url')")).rows;
  res.json(Object.fromEntries(rows.map(x=>[x.key,x.value])));
 }catch{res.status(500).json({error:{code:'SETTINGS_UNAVAILABLE',message:'Site အချက်အလက်ရယူ၍မရပါ။'}});}
});
app.post('/api/v1/auth/google',mobileAuthLimit,async(req,res)=>{
 const audience=String(process.env.GOOGLE_WEB_CLIENT_ID||process.env.GOOGLE_CLIENT_ID||'').trim();
 const idToken=String((req.body||{}).idToken||'');
 if(!audience)return res.status(503).json({error:{code:'GOOGLE_LOGIN_NOT_CONFIGURED',message:'Google Web/Server OAuth Client ID ကို Server မှာ မသတ်မှတ်ရသေးပါ။'}});
 if(!idToken||idToken.length>10000)return res.status(400).json({error:{code:'INVALID_ID_TOKEN',message:'Google ID Token မမှန်ပါ။'}});
 try{
  const ticket=await googleTokenClient.verifyIdToken({idToken,audience});
  const profile=ticket.getPayload();
  if(!profile||!profile.sub||!profile.email||profile.email_verified!==true)return res.status(401).json({error:{code:'UNVERIFIED_GOOGLE_ACCOUNT',message:'အတည်ပြုပြီးသော Google Account လိုအပ်ပါသည်။'}});
  const customer=(await pool.query(
   'INSERT INTO customers(provider,provider_id,email,name,avatar_url) VALUES($1,$2,$3,$4,$5) ON CONFLICT(provider,provider_id) DO UPDATE SET email=EXCLUDED.email,name=EXCLUDED.name,avatar_url=EXCLUDED.avatar_url,last_login_at=now() RETURNING id,provider,email,name,avatar_url',
   ['google',String(profile.sub),String(profile.email).toLowerCase(),String(profile.name||''),String(profile.picture||'')]
  )).rows[0];
  const refreshToken=crypto.randomBytes(48).toString('base64url');
  await pool.query('INSERT INTO customer_sessions(customer_id,refresh_token_hash,expires_at) VALUES($1,$2,now()+interval \'30 days\')',[customer.id,hashRefreshToken(refreshToken)]);
  res.status(200).json({customer,accessToken:issueCustomerAccessToken(customer),expiresIn:900,refreshToken,refreshExpiresIn:2592000,tokenType:'Bearer'});
 }catch(e){
  if(e&&(['42P01','42703'].includes(e.code)||String(e.code||'').startsWith('08')))return res.status(503).json({error:{code:'MOBILE_DATABASE_NOT_READY',message:'Mobile Database Migration သို့မဟုတ် Database Connection ကို စစ်ဆေးရန်လိုအပ်ပါသည်။'}});
  console.error('Mobile Google sign-in failed:',e.message);
  res.status(401).json({error:{code:'GOOGLE_SIGN_IN_FAILED',message:'Google Login အတည်ပြုမရပါ။'}});
 }
});
app.post('/api/v1/auth/refresh',mobileAuthLimit,async(req,res)=>{
 const raw=String((req.body||{}).refreshToken||'');
 if(!raw||raw.length>200)return res.status(400).json({error:{code:'INVALID_REFRESH_TOKEN',message:'Refresh Token မမှန်ပါ။'}});
 let client;
 try{
  client=await pool.connect();
  await client.query('BEGIN');
  const session=(await client.query('SELECT id,customer_id,expires_at,revoked_at FROM customer_sessions WHERE refresh_token_hash=$1 FOR UPDATE',[hashRefreshToken(raw)])).rows[0];
  if(!session){await client.query('ROLLBACK');return res.status(401).json({error:{code:'INVALID_REFRESH_TOKEN',message:'Refresh Token မမှန်ပါ။'}});}
  if(session.revoked_at){
   await client.query('UPDATE customer_sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE customer_id=$1',[session.customer_id]);
   await client.query('COMMIT');
   return res.status(401).json({error:{code:'REFRESH_TOKEN_REUSED',message:'Session ကို လုံခြုံရေးအရ ပိတ်လိုက်ပါပြီ။ ပြန်လည် Login ဝင်ပါ။'}});
  }
  if(new Date(session.expires_at).getTime()<=Date.now()){
   await client.query('UPDATE customer_sessions SET revoked_at=now() WHERE id=$1',[session.id]);
   await client.query('COMMIT');
   return res.status(401).json({error:{code:'REFRESH_TOKEN_EXPIRED',message:'Session သက်တမ်းကုန်ပါပြီ။'}});
  }
  const customer=(await client.query('SELECT id,provider,email,name,avatar_url FROM customers WHERE id=$1',[session.customer_id])).rows[0];
  if(!customer){await client.query('ROLLBACK');return res.status(401).json({error:{code:'CUSTOMER_NOT_FOUND',message:'Customer account မတွေ့ပါ။'}});}
  const nextToken=crypto.randomBytes(48).toString('base64url');
  const next=(await client.query('INSERT INTO customer_sessions(customer_id,refresh_token_hash,expires_at) VALUES($1,$2,now()+interval \'30 days\') RETURNING id',[customer.id,hashRefreshToken(nextToken)])).rows[0];
  await client.query('UPDATE customer_sessions SET revoked_at=now(),replaced_by=$1 WHERE id=$2',[next.id,session.id]);
  await client.query('COMMIT');
  res.json({customer,accessToken:issueCustomerAccessToken(customer),expiresIn:900,refreshToken:nextToken,refreshExpiresIn:2592000,tokenType:'Bearer'});
 }catch(e){
  if(client)await client.query('ROLLBACK').catch(()=>{});
  console.error('Mobile token refresh failed:',e.message);
  res.status(500).json({error:{code:'REFRESH_FAILED',message:'Session ပြန်လည်အသစ်ပြုလုပ်မရပါ။'}});
 }finally{if(client)client.release();}
});
app.post('/api/v1/auth/logout',mobileAuthLimit,async(req,res)=>{
 const raw=String((req.body||{}).refreshToken||'');
 if(!raw||raw.length>200)return res.status(400).json({error:{code:'INVALID_REFRESH_TOKEN',message:'Refresh Token မမှန်ပါ။'}});
 try{
  await pool.query('UPDATE customer_sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE refresh_token_hash=$1',[hashRefreshToken(raw)]);
  res.json({ok:true});
 }catch{res.status(500).json({error:{code:'LOGOUT_FAILED',message:'Logout မအောင်မြင်ပါ။'}});}
});
app.get('/api/v1/customer/me',requireMobileCustomer,async(req,res)=>{
 try{
  const customer=(await pool.query('SELECT id,provider,email,name,avatar_url,created_at FROM customers WHERE id=$1',[req.mobileCustomer.customerId])).rows[0];
  if(!customer)return res.status(404).json({error:{code:'CUSTOMER_NOT_FOUND',message:'Customer account မတွေ့ပါ။'}});
  res.json(customer);
 }catch{res.status(500).json({error:{code:'CUSTOMER_UNAVAILABLE',message:'Customer အချက်အလက်ရယူမရပါ။'}});}
});
app.post('/api/v1/orders',requireMobileCustomer,mobileWriteLimit,async(req,res)=>{
 const b=req.body||{};
 if(!validText(b.customerName,120)||!validText(b.phone,40)||!validText(b.brief,3000)||!Number.isInteger(Number(b.serviceId))||!validText(b.packageName,160))
  return res.status(400).json({error:{code:'INVALID_ORDER',message:'အမည်၊ ဖုန်း၊ Service၊ Package နှင့် လိုအပ်ချက်ကို ဖြည့်ပါ။'}});
 try{
  const service=(await pool.query('SELECT * FROM services WHERE id=$1 AND active=true',[Number(b.serviceId)])).rows[0];
  if(!service)return res.status(400).json({error:{code:'SERVICE_NOT_FOUND',message:'Service မတွေ့ပါ။'}});
  const packages=typeof service.packages==='string'?JSON.parse(service.packages):service.packages;
  const pkg=packages.find(p=>p.name===b.packageName);
  if(!pkg||!Number.isFinite(Number(pkg.price))||Number(pkg.price)<0)return res.status(400).json({error:{code:'PACKAGE_NOT_FOUND',message:'Package မတွေ့ပါ။'}});
  const code='HK-'+crypto.randomBytes(4).toString('hex').toUpperCase();
  const row=(await pool.query(
   'INSERT INTO orders(order_code,customer_id,customer_name,phone,contact,service_id,service_name,package_name,price,brief) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING order_code,created_at,status,payment_status,price',
   [code,req.mobileCustomer.customerId,b.customerName.trim(),b.phone.trim(),String(b.contact||'').slice(0,150),service.id,service.name,pkg.name,Number(pkg.price),b.brief.trim()]
  )).rows[0];
  res.status(201).json(row);
 }catch(e){
  if(e.code==='42P01'||e.code==='42703')return res.status(503).json({error:{code:'MOBILE_MIGRATION_REQUIRED',message:'Mobile Database Migration မတင်ရသေးပါ။'}});
  console.error('Mobile order creation failed:',e.message);
  res.status(500).json({error:{code:'ORDER_CREATE_FAILED',message:'Order တင်၍မရပါ။'}});
 }
});
app.get('/api/v1/orders',requireMobileCustomer,async(req,res)=>{
 const limit=Math.min(50,Math.max(1,Number.parseInt(req.query.limit,10)||20));
 try{
  const rows=await pool.query('SELECT order_code,service_name,package_name,price,status,payment_status,created_at,updated_at FROM orders WHERE customer_id=$1 ORDER BY created_at DESC LIMIT $2',[req.mobileCustomer.customerId,limit]);
  res.json({items:rows.rows});
 }catch(e){
  if(e.code==='42703')return res.status(503).json({error:{code:'MOBILE_MIGRATION_REQUIRED',message:'Mobile Database Migration မတင်ရသေးပါ။'}});
  res.status(500).json({error:{code:'ORDERS_UNAVAILABLE',message:'Order များရယူမရပါ။'}});
 }
});
app.get('/api/v1/orders/:code',requireMobileCustomer,async(req,res)=>{
 try{
  const row=(await pool.query('SELECT order_code,service_name,package_name,price,status,payment_status,created_at,updated_at FROM orders WHERE order_code=$1 AND customer_id=$2',[String(req.params.code).toUpperCase(),req.mobileCustomer.customerId])).rows[0];
  if(!row)return res.status(404).json({error:{code:'ORDER_NOT_FOUND',message:'သင့် Account ထဲတွင် Order မတွေ့ပါ။'}});
  res.json(row);
 }catch(e){
  if(e.code==='42703')return res.status(503).json({error:{code:'MOBILE_MIGRATION_REQUIRED',message:'Mobile Database Migration မတင်ရသေးပါ။'}});
  res.status(500).json({error:{code:'ORDER_UNAVAILABLE',message:'Order ရယူမရပါ။'}});
 }
});
app.post('/api/v1/orders/:code/payment-submissions',requireMobileCustomer,mobileWriteLimit,async(req,res)=>{
 const b=req.body||{};
 if(!validText(b.phone,40)||!validText(b.method,80)||typeof b.reference!=='string'||b.reference.length>160||!validText(b.referenceLast6,6)||!/^[0-9]{6}$/.test(b.referenceLast6)||!/^\d{4}-\d{2}-\d{2}$/.test(String(b.paidDate||''))||!/^\d{2}:\d{2}$/.test(String(b.paidTime||'')))
  return res.status(400).json({error:{code:'INVALID_PAYMENT_SUBMISSION',message:'Payment အချက်အလက်များကို မှန်ကန်စွာဖြည့်ပါ။'}});
 let client;
 try{
  client=await pool.connect();
  await client.query('BEGIN');
  const order=(await client.query('SELECT * FROM orders WHERE order_code=$1 AND customer_id=$2 AND phone=$3 FOR UPDATE',[String(req.params.code).toUpperCase(),req.mobileCustomer.customerId,b.phone.trim()])).rows[0];
  if(!order){await client.query('ROLLBACK');return res.status(404).json({error:{code:'ORDER_NOT_FOUND',message:'သင့် Account ထဲတွင် Order မတွေ့ပါ။'}});}
  if(order.payment_status==='paid'){await client.query('ROLLBACK');return res.status(409).json({error:{code:'ALREADY_PAID',message:'Payment အတည်ပြုပြီးဖြစ်ပါသည်။'}});}
  const pending=(await client.query("SELECT id FROM payments WHERE order_id=$1 AND status='pending' LIMIT 1",[order.id])).rows[0];
  if(pending){await client.query('ROLLBACK');return res.status(409).json({error:{code:'PAYMENT_PENDING',message:'Payment ကို Admin စစ်ဆေးနေဆဲဖြစ်ပါသည်။'}});}
  await client.query('INSERT INTO payments(order_id,method,reference,amount,paid_date,paid_time,reference_last6) VALUES($1,$2,$3,$4,$5,$6,$7)',[order.id,b.method.trim(),b.reference.trim(),order.price,b.paidDate,b.paidTime,b.referenceLast6]);
  await client.query("UPDATE orders SET payment_status='submitted',updated_at=now() WHERE id=$1",[order.id]);
  await client.query('COMMIT');
  res.status(201).json({message:'Payment တင်ပြပြီးပါပြီ။ Admin က ကိုယ်တိုင်စစ်ဆေးအတည်ပြုပါမည်။',status:'pending'});
 }catch(e){
  if(client)await client.query('ROLLBACK').catch(()=>{});
  if(e.code==='42703')return res.status(503).json({error:{code:'MOBILE_MIGRATION_REQUIRED',message:'Mobile Database Migration မတင်ရသေးပါ။'}});
  console.error('Mobile payment submission failed:',e.message);
  res.status(500).json({error:{code:'PAYMENT_SUBMISSION_FAILED',message:'Payment တင်ပြမရပါ။'}});
 }finally{if(client)client.release();}
});

app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
if(!process.env.DATABASE_URL||!SECRET||SECRET.length<32){console.error('Startup failed: DATABASE_URL and JWT_SECRET must be configured.');process.exit(1);}else{initialize().then(()=>ensureOrderTables()).then(()=>app.listen(PORT,()=>console.log('HTET KABAR API listening on '+PORT))).catch(e=>{console.error('Startup failed:',e.message);process.exit(1);});}
