// Build required. Mock Auth and PostgREST for end-to-end rendering and actions.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import sharp from 'sharp';
const owner='11111111-1111-4111-8111-111111111111',employee='22222222-2222-4222-8222-222222222222',company='33333333-3333-4333-8333-333333333333',site='44444444-4444-4444-8444-444444444444',jobId='55555555-5555-4555-8555-555555555555',invite='66666666-6666-4666-8666-666666666666';
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const member={user_id:employee,company_id:company,display_name:'Technicien Test',email:'employee@example.invalid',active:true};
const job={id:jobId,employee_id:employee,company_id:company,chantier_id:site,title:'Intervention caméra',address:'Adresse de test',instructions:'Contrôle de la caméra',work_date:day,start_time:'08:00:00',end_time:'10:00:00',status:'planned'};let reports=[],photos=[];const objects=new Map();const serviceKey='local_service_key';
const user=id=>({id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});
const mock=createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),path=u.pathname,table=path.split('/').at(-1);let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url')).sub}catch{};res.setHeader('content-type','application/json');const out=value=>res.end(JSON.stringify(value));
if(path.startsWith('/storage/v1/object/')){
 const key=path.replace(/^\/storage\/v1\/object\/(?:authenticated\/)?flash-team-photos\//,'');
 if(req.headers.authorization!=='Bearer '+serviceKey){res.statusCode=403;return out({message:'refusé'});}
 if(req.method==='POST'){const chunks=[];req.on('data',x=>chunks.push(x));req.on('end',()=>{objects.set(key,Buffer.concat(chunks));out({Key:'flash-team-photos/'+key});});return;}
 if(req.method==='GET'&&objects.has(key)){res.setHeader('content-type','image/jpeg');return res.end(objects.get(key));}
 res.statusCode=404;return out({message:'missing'});
}
if(path==='/auth/v1/user')return out(user(id));
if(table==='team_employee_company')return out(id===employee&&member.active?company:null);
if(table==='submit_team_report'||table==='submit_team_report_with_photos'){let raw='';req.on('data',x=>raw+=x);req.on('end',()=>{const p=JSON.parse(raw);if(id!==employee||!member.active||p.p_id!==jobId||job.status!=='planned'){res.statusCode=403;return out({message:'Accès refusé'});}const reportId='77777777-7777-4777-8777-777777777777';if(p.p_paths?.some(path=>!objects.has(path))){res.statusCode=400;return out({message:'photo missing'});}photos=(p.p_paths??[]).map((path,i)=>({id:i===0?'88888888-8888-4888-8888-888888888888':'99999999-9999-4999-8999-999999999999',report_id:reportId,company_id:company,employee_id:employee,category:p.p_categories[i],position:i+1,storage_path:path}));reports.push({id:reportId,employee_id:employee,company_id:company,assignment_id:jobId,body:p.p_body,created_at:new Date().toISOString()});if(p.p_complete)job.status='completed';out(reports[0].id);});return;}
let data=table==='profiles'?(id===owner?[{id:owner,company_id:company}]:[]):table==='billing_subscriptions'?(id===owner?[{company_id:company,status:'active',current_period_end:'2099-12-31T23:59:59Z'}]:[]):table==='companies'?[{id:company,name:'Entreprise Test'}]:table==='chantiers'?[{id:site,company_id:company,name:'Chantier Test',address:'Adresse de test'}]:table==='team_members'?[member]:table==='team_invitations'&&id===owner?[{company_id:company,token:invite,email:'new@example.invalid',display_name:'Nouveau',expires_at:'2099-12-31T23:59:59Z',revoked_at:null,consumed_at:null}]:table==='team_assignments'&&(id===owner||id===employee&&member.active)?[job]:table==='team_reports'&&(id===owner||id===employee&&member.active)?reports:table==='team_report_photos'&&(id===owner||id===employee&&member.active||req.headers.authorization==='Bearer '+serviceKey)?photos:[];
if(Array.isArray(data))for(const field of ['id','user_id','employee_id','company_id']){const f=u.searchParams.get(field);if(f?.startsWith('eq.'))data=data.filter(x=>x[field]===f.slice(3));}return out(data);});
await new Promise(r=>mock.listen(3994,'127.0.0.1',r));
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:3994',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fake_test_key_123',NEXT_TELEMETRY_DISABLED:'1',DASH_FLASH_ADMIN_USER_ID:'',SUPABASE_SERVICE_ROLE_KEY:serviceKey};
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3995'],{env,stdio:'ignore'});
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function cookie(id){const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.fake';return 'sb-127-auth-token=base64-'+encode({access_token:token,refresh_token:'fake-local',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user:user(id)});}
const base='http://127.0.0.1:3995';
const get=async(path,id)=>{let response=await fetch(base+path,{redirect:'manual',headers:id?{Cookie:cookie(id)}:{}});return {status:response.status,loc:response.headers.get('location')||'',cache:response.headers.get('cache-control')||'',robots:response.headers.get('x-robots-tag')||'',text:await response.text()};};
try{
 for(let i=0;i<60;i++){try{await get('/connexion');break;}catch{await new Promise(r=>setTimeout(r,200));}}
 const anon=await get('/equipe');assert.match(anon.loc,/connexion/);
 const ownerView=await get('/equipe?vue=jour&date='+day,owner);assert.equal(ownerView.status,200);assert.match(ownerView.text,/Mon équipe/);assert.match(ownerView.text,/Inviter un salarié/);assert.match(ownerView.text,/Intervention caméra/);assert.match(ownerView.cache,/no-store/);
 const join=await get('/rejoindre?token='+invite);assert.equal(join.status,200);assert.match(join.text,/Activer mon compte salarié/);assert.match(join.cache,/no-store/);assert.match(join.robots,/noindex/);
 for(const path of ['/','/equipe','/clients','/devis','/argent','/pdf/devis/'+jobId]){const r=await get(path,employee);assert.match(r.loc+' '+r.text,/\/mon-planning/,path+' employee redirected');assert.doesNotMatch(r.text,/Radar Argent/);}
 const emp=await get('/mon-planning?vue=jour&date='+day,employee);assert.equal(emp.status,200);assert.match(emp.text,/Mon planning/);assert.match(emp.text,/Intervention caméra/);assert.match(emp.text,/Transmettre le compte rendu/);assert.match(emp.text,/Installer DASH FLASH sur mon téléphone/);assert.match(emp.cache,/no-store/);assert.match(emp.robots,/noindex/);assert.doesNotMatch(emp.text,/Modifier le planning|Inviter un salarié/);

 const form=[...emp.text.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map(m=>m[0]).find(f=>f.includes('name="body"'));assert.ok(form);
 function formData(){const data=new FormData();for(const input of form.matchAll(/<input\b[^>]*>/g)){const name=input[0].match(/\bname="([^"]+)"/)?.[1];if(name&&name!=='photos')data.set(name,input[0].match(/\bvalue="([^"]*)"/)?.[1]??'');}data.set('body','Rapport test transmis');data.set('complete','yes');return data;}
 const invalid=formData();invalid.append('photos',new Blob(['not a valid JPEG'],{type:'image/jpeg'}),'fake.jpg');invalid.append('photoCategory','apres');
 const invalidPost=await fetch(base+'/mon-planning',{method:'POST',headers:{Cookie:cookie(employee),Origin:base},body:invalid,redirect:'manual'});assert.equal(invalidPost.status,303);assert.match(invalidPost.headers.get('location')??'',/erreur=photos/);assert.equal(reports.length,0);assert.equal(objects.size,0);assert.equal(job.status,'planned');
 if(process.env.TEST_TEAM_BROWSER==='1'){
   const sample=await sharp({create:{width:64,height:48,channels:3,background:'#138bd1'}}).jpeg().toBuffer();
   const check=spawn('python',['tests/team-mobile-browser.py'],{env:{...process.env,TEAM_OWNER_COOKIE:cookie(owner),TEAM_EMPLOYEE_COOKIE:cookie(employee),TEAM_PHOTO_BASE64:sample.toString("base64"),TEAM_BROWSER_SUBMIT:"1"},stdio:'inherit'});
   const code=await new Promise((resolve,reject)=>{check.once('exit',resolve);check.once('error',reject);});assert.equal(code,0,'responsive Chromium test');assert.equal(photos.length,2,'two photos uploaded in browser');
 } else {
   const data=formData();const jpg=await sharp({create:{width:64,height:48,channels:3,background:'#138bd1'}}).jpeg().toBuffer();
   data.append('photos',new Blob([jpg],{type:'image/jpeg'}),'photo.jpg');data.append('photoCategory','apres');
   const post=await fetch(base+'/mon-planning',{method:'POST',headers:{Cookie:cookie(employee),Origin:base},body:data,redirect:'manual'});assert.equal(post.status,303);assert.match(post.headers.get('location')??'',/ok=rapport/);
 }
 assert.equal(reports[0].body,'Rapport test transmis');assert.equal(job.status,'completed');
 const done=await get('/equipe?vue=jour&date='+day,owner);assert.match(done.text,/Rapport test transmis/);assert.match(done.text,/Terminée/);assert.match(done.text,/Photos de l’intervention/);assert.match(done.text,/Après.{0,30}Agrandir/);
 const photoId=photos[0].id;const photoPath='/api/equipe/photos/'+photoId;
 for(const actor of [owner,employee]){const image=await fetch(base+photoPath,{headers:{Cookie:cookie(actor)}});assert.equal(image.status,200);assert.match(image.headers.get('cache-control'),/no-store/);assert.match(image.headers.get('content-type'),/image\/jpeg/);assert.equal((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).format,'jpeg');}
 assert.equal((await get(photoPath)).status,404);assert.equal((await get(photoPath,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')).status,404);
 member.active=false;const disabled=await get('/mon-planning',employee);assert.match(disabled.text,/Accès indisponible/);assert.doesNotMatch(disabled.text,/Intervention caméra|Rapport test transmis/);assert.equal((await get(photoPath,employee)).status,404);
 const manifest=await get('/manifest.webmanifest');assert.equal(JSON.parse(manifest.text).display,'standalone');const icon=await fetch(base+'/pwa-icon-192');assert.equal(icon.status,200);assert.match(icon.headers.get('content-type'),/image\/png/);const bytes=Buffer.from(await icon.arrayBuffer());assert.equal(bytes.readUInt32BE(16),192);assert.equal(bytes.readUInt32BE(20),192);
 console.log('PASS : parcours HTTP dirigeant, salarié, invitation, rapports, compte désactivé et installation mobile (Supabase simulé).');
}finally{server.kill();mock.close();}
