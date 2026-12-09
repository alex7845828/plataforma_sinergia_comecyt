const {spawn}=require('node:child_process');
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const area=path.join(__dirname,'work','prueba-'+Date.now());const install=path.join(area,'Aplicación ÁGORA');const data=path.join(area,'Datos de prueba');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let child,url;
function finish(p){return new Promise((r,j)=>{p.on('error',j);p.on('exit',c=>c===0?r():j(Error('Proceso falló: '+c)));});}
async function start(){const status=path.join(data,'estado.json');if(fs.existsSync(status))fs.unlinkSync(status);
 child=spawn(path.join(install,'runtime/node.exe'),[path.join(install,'arranque.cjs'),data],{windowsHide:true,stdio:['pipe','pipe','pipe']});child.stdout.on('data',x=>process.stdout.write(x));child.stderr.on('data',x=>process.stderr.write(x));
 for(let i=0;i<180;i++){if(fs.existsSync(status)){const s=JSON.parse(fs.readFileSync(status));if(s.url){url=s.url;return;}if(s.texto.startsWith('No se pudo'))throw Error(s.texto);}if(child.exitCode!==null)throw Error('Arranque detenido');await sleep(1000);}throw Error('Tiempo de arranque agotado');
}
async function stop(){if(child&&child.exitCode===null){child.stdin.write('salir\n');await Promise.race([finish(child),sleep(15000).then(()=>{if(child.exitCode===null)throw Error('No cerró limpiamente');})]);}}
async function request(route,token,body,method='GET'){const r=await fetch(url+route,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});assert.equal(r.status,200,route);return r.json();}
async function main(){
 await finish(spawn(path.resolve(__dirname,'../../entregables/Agora-Pruebas-Windows-x64.exe'),['/silent','/dest='+install],{windowsHide:true}));
 assert.ok(fs.existsSync(path.join(install,'Agora.exe')));assert.ok(!fs.existsSync(path.join(install,'app/Backend/.env')));
 await start();const creds=fs.readFileSync(path.join(data,'Accesos.txt'),'utf8');const passwords=[...creds.matchAll(/Contraseña: (.+)/g)].map(x=>x[1].trim());const tokens={};
 for(const [i,rol,correo] of [[0,'admin','agora'],[1,'alumno','alumno@agora.test'],[2,'docente','docente@agora.test']]){const r=await request('/api/auth/login',null,{correo,contraseña:passwords[i],rol},'POST');assert.equal(r.role,rol);tokens[rol]=r.token;}
 const progreso=await request('/api/alumno/progreso',tokens.alumno);assert.equal(progreso.modulos.length,11);assert.equal(progreso.modulos.reduce((n,m)=>n+m.total_contenidos,0),81);
 await request('/api/admin/dashboard',tokens.admin);const docente=await request('/api/docente/panel',tokens.docente);assert.equal(docente.alumnos.length,1);
 const estado=await request('/api/tutor/estado',tokens.alumno);assert.equal(estado.configurado,false);
 const perfil=await request('/api/experiencia/perfil',tokens.alumno);await request('/api/experiencia/perfil',tokens.alumno,{revision:perfil.revision,meta_semanal:4},'PUT');
 for(const route of ['/login','/inicio','/repaso','/docente/inicio','/admin/inicio']){const r=await fetch(url+route);assert.equal(r.status,200);assert.ok((await r.text()).includes('id="root"'));}
 const manifest=fs.readdirSync(path.join(install,'web/assets'));for(const file of manifest.filter(f=>f.endsWith('.js'))){const r=await fetch(url+'/assets/'+file);assert.equal(r.status,200,file);}
 const port=new URL(url).port;await stop();await assert.rejects(fetch(`http://127.0.0.1:${port}/api/auth/test`));await start();
 const r=await request('/api/auth/login',null,{correo:'alumno@agora.test',contraseña:passwords[1],rol:'alumno'},'POST');assert.equal((await request('/api/experiencia/perfil',r.token)).preferencias.meta_semanal,4);
 console.log(JSON.stringify({instalacion:'OK',cuentas:3,modulos:11,contenidos:81,javascript:manifest.filter(f=>f.endsWith('.js')).length,persistencia:'OK',directorio:area}));await stop();
}
main().catch(async e=>{console.error(e);await stop().catch(()=>{});process.exitCode=1;});
