import { spawn } from 'node:child_process';
import { mkdir, cp, readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createWriteStream, existsSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import '../config/seguridad.js';
import { directorioAvatares, directorioCertificados } from '../config/archivos.js';
const backend=fileURLToPath(new URL('../',import.meta.url));
const raiz=path.resolve(backend,'../../..','respaldos-locales');
const destino=path.join(raiz,new Date().toISOString().replace(/[:.]/g,'-'));
const mysqlBin=process.env.MYSQLDUMP_BIN || (existsSync('C:/xampp/mysql/bin/mysqldump.exe')?'C:/xampp/mysql/bin/mysqldump.exe':'mysqldump');
export async function inventario(dir,prefijo='') {
 const lista=[];
 for(const e of await readdir(dir,{withFileTypes:true})){
  const rel=prefijo?`${prefijo}/${e.name}`:e.name;if(e.isSymbolicLink())throw Error('El respaldo no admite enlaces simbólicos');
  if(e.isDirectory())lista.push(...await inventario(path.join(dir,e.name),rel));
  else if(e.name!=='manifest.json'){const data=await readFile(path.join(dir,e.name));lista.push({archivo:rel,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});}
 }return lista;
}
async function main(){
 await mkdir(destino,{recursive:true});
 const args=['--single-transaction','--quick','--hex-blob','--skip-lock-tables','--routines','--triggers',`--host=${process.env.DB_HOST||'localhost'}`,`--port=${process.env.DB_PORT||3306}`,`--user=${process.env.DB_USER||'root'}`,process.env.DB_NAME||'bd_comecyt'];
 const proceso=spawn(mysqlBin,args,{windowsHide:true,env:{...process.env,MYSQL_PWD:process.env.DB_PASSWORD||''},stdio:['ignore','pipe','pipe']});
 let errorSalida='';proceso.stderr.on('data',d=>{errorSalida+=d.toString()});
 const salida=new Promise((resolve,reject)=>{proceso.once('error',reject);proceso.once('exit',code=>code===0?resolve():reject(Error('mysqldump no pudo terminar; revisa conexión y permisos.')))});
 await Promise.all([pipeline(proceso.stdout,createWriteStream(path.join(destino,'database.sql'))),salida]);
 for (const [origen, carpeta] of [[directorioCertificados, 'Certificados'], [directorioAvatares, 'public/avatars']]) {
  if (existsSync(origen)) await cp(origen, path.join(destino, carpeta), { recursive: true, errorOnExist: true, force: false });
 }
 const archivos=await inventario(destino);const manifest={version:1,creado_en:new Date().toISOString(),base:process.env.DB_NAME||'bd_comecyt',archivos};
 await writeFile(path.join(destino,'manifest.json'),JSON.stringify(manifest,null,2));
 console.log(JSON.stringify({respaldo:destino,archivos:archivos.length,verificacion:'Ejecuta node scripts/verificarRespaldo.js con esta carpeta.'}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1});
