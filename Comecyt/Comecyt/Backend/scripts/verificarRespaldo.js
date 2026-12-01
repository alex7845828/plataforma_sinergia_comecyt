import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { pool } from '../config/database.js';
import { inventario } from './respaldoCompleto.js';
const carpeta=path.resolve(process.argv[2]||'');
const temporal='agora_restore_'+randomUUID().replaceAll('-','');let creada=false;
try{
 if(!process.argv[2])throw Error('Indica la carpeta del respaldo.');
 const manifest=JSON.parse(await readFile(path.join(carpeta,'manifest.json'),'utf8'));
 const actual=await inventario(carpeta);
 if(manifest.version!==1||!Array.isArray(manifest.archivos)||!manifest.archivos.length)throw Error('Manifiesto inválido');
 const ordenar=x=>JSON.stringify([...x].sort((a,b)=>a.archivo.localeCompare(b.archivo)));
 if(ordenar(actual)!==ordenar(manifest.archivos))throw Error('El respaldo está incompleto o cambió después de crearse.');
 const sql=await readFile(path.join(carpeta,'database.sql'),'utf8');
 if(/^\s*(?:USE\s|CREATE\s+DATABASE|DROP\s+DATABASE|SOURCE\s|\\!)/im.test(sql))throw Error('El SQL contiene instrucciones fuera de la base temporal.');
 await pool.query('CREATE DATABASE ??',[temporal]);creada=true;
 const bin=process.env.MYSQL_BIN||(existsSync('C:/xampp/mysql/bin/mysql.exe')?'C:/xampp/mysql/bin/mysql.exe':'mysql');
 const child=spawn(bin,[`--host=${process.env.DB_HOST||'localhost'}`,`--port=${process.env.DB_PORT||3306}`,`--user=${process.env.DB_USER||'root'}`,temporal],{windowsHide:true,env:{...process.env,MYSQL_PWD:process.env.DB_PASSWORD||''},stdio:['pipe','ignore','pipe']});
 child.stderr.resume();const finish=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',c=>c===0?resolve():reject(Error('Falló la restauración temporal')))});
 await Promise.all([pipeline(createReadStream(path.join(carpeta,'database.sql')),child.stdin),finish]);
 const [tables]=await pool.query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE=?',[temporal,'BASE TABLE']);
 for(const t of tables){const [r]=await pool.query('CHECK TABLE ??.??',[temporal,t.TABLE_NAME]);if(!r.some(i=>i.Msg_type==='status'&&i.Msg_text==='OK'))throw Error('Tabla restaurada inválida');}
 await pool.query(`CREATE TABLE IF NOT EXISTS respaldos_verificados (respaldo_id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL, creado_en DATETIME NOT NULL, verificado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP, archivos INT NOT NULL, tablas INT NOT NULL)`);
 await pool.query('INSERT INTO respaldos_verificados(nombre,creado_en,archivos,tablas) VALUES(?,?,?,?)',[path.basename(carpeta),new Date(manifest.creado_en),actual.length,tables.length]);
 console.log(JSON.stringify({integridad:'OK',restauracion:'OK',archivos:actual.length,tablas:tables.length,datos_reales_modificados:false}));
} catch(e){console.error(e.message);process.exitCode=1;}
finally{if(creada&&/^agora_restore_[a-f0-9]{32}$/.test(temporal))await pool.query('DROP DATABASE ??',[temporal]);await pool.end();}
