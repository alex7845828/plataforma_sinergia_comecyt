const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const {createRequire} = require('node:module');
const root = __dirname;
const backend = path.join(root,'app','Backend');
const req = createRequire(path.join(backend,'package.json'));
const mysql = req('mysql2/promise');
const bcrypt = req('bcryptjs');
const data = path.resolve(process.argv[2] || path.join(process.env.LOCALAPPDATA,'AgoraPruebas','datos'));
fs.mkdirSync(data,{recursive:true});
const statusFile = path.join(data,'estado.json');
const log = fs.createWriteStream(path.join(data,'arranque.log'),{flags:'a'});
let motor,api,config,cerrando=false;
function estado(texto,url=''){fs.writeFileSync(statusFile,JSON.stringify({texto,url}));console.log(texto);}
function ejecutar(exe,args,env={},cwd=data){
 const p=spawn(exe,args,{cwd,env:{...process.env,...env},windowsHide:true,stdio:['ignore','pipe','pipe']});
 p.stdout.pipe(log,{end:false});p.stderr.pipe(log,{end:false});return p;
}
function termina(p){return new Promise((resolve,reject)=>{p.once('error',reject);p.once('exit',code=>code===0?resolve():reject(Error('Un componente no pudo iniciar. Consulta arranque.log.')));});}
async function puerto(preferido=0){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(preferido,'127.0.0.1',()=>{const port=s.address().port;s.close(()=>resolve(port));});});}
function esperar(ms){return new Promise(r=>setTimeout(r,ms));}
async function conexion(){return mysql.createConnection({host:'127.0.0.1',port:config.dbPort,user:'root',password:config.dbPassword,multipleStatements:true});}
async function main(){
 estado('Preparando tu espacio de pruebas…');
 const configPath=path.join(data,'configuracion.json');
 if(fs.existsSync(configPath))config=JSON.parse(fs.readFileSync(configPath,'utf8'));
 else{
  const clave=()=>crypto.randomBytes(12).toString('base64url');
  const admin=clave(),alumno=clave(),docente=clave();
  config={dbPassword:clave(),jwt:clave()+clave(),adminHash:await bcrypt.hash(admin,12),alumnoHash:await bcrypt.hash(alumno,10),docenteHash:await bcrypt.hash(docente,10)};
  fs.writeFileSync(configPath,JSON.stringify(config));
  fs.writeFileSync(path.join(data,'Accesos.txt'),`ÁGORA · instalación de prueba\r\n\r\nAdministrador: agora\r\nContraseña: ${admin}\r\n\r\nAlumno: alumno@agora.test\r\nContraseña: ${alumno}\r\n\r\nDocente: docente@agora.test\r\nContraseña: ${docente}\r\n\r\nDatos independientes de otras computadoras. Conserva este archivo en privado.\r\n`);
 }
 config.dbPort=await puerto();
 const dbDir=path.join(data,'mysql');
 if(!fs.existsSync(path.join(dbDir,'mysql'))){
  estado('Creando la base de datos local (primer inicio)…');
  await termina(ejecutar(path.join(root,'mariadb','bin','mysql_install_db.exe'),[`--datadir=${dbDir}`,`--password=${config.dbPassword}`,`--port=${config.dbPort}`]));
 }
 motor=ejecutar(path.join(root,'mariadb','bin','mysqld.exe'),['--no-defaults',`--basedir=${path.join(root,'mariadb')}`,`--datadir=${dbDir}`,`--port=${config.dbPort}`,'--bind-address=127.0.0.1','--skip-name-resolve',`--pid-file=${path.join(data,'mysql.pid')}`]);
 motor.once('error',e=>estado('No se pudo abrir MariaDB: '+e.message));
 let db;
 for(let i=0;i<120;i++){try{db=await conexion();break;}catch{if(motor.exitCode!==null)throw Error('MariaDB terminó antes de iniciar. Consulta arranque.log.');await esperar(500);}}
 if(!db)throw Error('La base de datos no respondió a tiempo.');
 const [[existe]]=await db.query("SELECT COUNT(*) AS n FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='agora_pruebas'");
 if(!existe.n){
  await db.query('CREATE DATABASE agora_pruebas CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci');
  await db.changeUser({database:'agora_pruebas'});
  try{await db.query(fs.readFileSync(path.join(root,'schema.sql'),'utf8'));}catch(e){await db.query('DROP DATABASE agora_pruebas');throw e;}
 }else await db.changeUser({database:'agora_pruebas'});
 const httpPort=await puerto(config.webPort||0).catch(()=>puerto());config.webPort=httpPort;fs.writeFileSync(configPath,JSON.stringify(config));
 const tutorPath=path.join(data,'Tutor.env');
 if(!fs.existsSync(tutorPath))fs.writeFileSync(tutorPath,'# Añade tu clave y reinicia ÁGORA. No compartas este archivo.\nOPENROUTER_API_KEY=\n');
 const tutor=req('dotenv').parse(fs.readFileSync(tutorPath));
 const env={DB_HOST:'127.0.0.1',DB_PORT:String(config.dbPort),DB_USER:'root',DB_PASSWORD:config.dbPassword,DB_NAME:'agora_pruebas',JWT_SECRET:config.jwt,ADMIN_PASSWORD_HASH:config.adminHash,PORT:String(httpPort),AGORA_HOST:'127.0.0.1',AGORA_STATIC_DIR:path.join(root,'web'),CERTS_DIR:path.join(data,'Certificados'),MODULOS_VISTA_PREVIA_ACTIVA:'false',OPENROUTER_API_KEY:tutor.OPENROUTER_API_KEY||'',OPENAI_API_KEY:'',WHATSAPP_TOKEN:'',WHATSAPP_PHONE_NUMBER_ID:'',WHATSAPP_VERIFY_TOKEN:''};
 estado('Sincronizando cursos y cuentas de demostración…');
 for(const script of ['sincronizarCatalogo.js','prepararSeguimiento.js','configurarAdministrador.js'])await termina(ejecutar(process.execPath,[path.join(backend,'scripts',script),...(script==='sincronizarCatalogo.js'?['--aplicar']:[])],env));
 await db.query("INSERT IGNORE INTO ALUMNO(nombre,apellido,correo,contraseña) VALUES('Alumno','de prueba','alumno@agora.test',?)",[config.alumnoHash]);
 await db.query("INSERT IGNORE INTO DOCENTE(nombre,apellido,correo,contraseña) VALUES('Docente','de prueba','docente@agora.test',?)",[config.docenteHash]);
 const [[a]]=await db.query("SELECT alumno_id FROM ALUMNO WHERE correo='alumno@agora.test'");
 const [[d]]=await db.query("SELECT docente_id FROM DOCENTE WHERE correo='docente@agora.test'");
 const [[g]]=await db.query("SELECT grupo_id FROM grupos_aprendizaje WHERE docente_id=? AND nombre='Grupo de demostración'",[d.docente_id]);
 const grupo=g?.grupo_id || (await db.query("INSERT INTO grupos_aprendizaje(nombre,docente_id) VALUES('Grupo de demostración',?)",[d.docente_id]))[0].insertId;
 await db.query('INSERT IGNORE INTO grupo_alumnos(grupo_id,alumno_id) VALUES(?,?)',[grupo,a.alumno_id]);await db.end();
 api=ejecutar(process.execPath,[path.join(backend,'index.js')],env);
 api.once('error',e=>estado('No se pudo abrir la plataforma: '+e.message));
 const url=`http://127.0.0.1:${httpPort}`;
 for(let i=0;i<120;i++){
  try{const r=await fetch(url+'/api/auth/test');if(r.ok){estado('Plataforma lista. Abre el navegador e inicia sesión.',url);return;}}catch{}
  if(api.exitCode!==null)throw Error('La API no pudo iniciar. Consulta arranque.log.');await esperar(500);
 }throw Error('La plataforma no respondió a tiempo.');
}
async function cerrar(){if(cerrando)return;cerrando=true;estado('Cerrando la plataforma…');if(api&&!api.killed)api.kill();
 if(motor&&motor.exitCode===null){try{const db=await conexion();await db.query('SHUTDOWN');await db.end();}catch{}for(let i=0;i<20&&motor.exitCode===null;i++)await esperar(250);if(motor.exitCode===null)motor.kill();}
 estado('Plataforma detenida. Tus datos se conservan.');log.end();process.exit(0);
}
process.stdin.resume();process.stdin.on('data',()=>cerrar());process.stdin.on('end',()=>cerrar());process.on('SIGTERM',cerrar);
main().catch(async e=>{estado('No se pudo iniciar: '+e.message);if(api)api.kill();if(motor)motor.kill();log.end();process.exitCode=1;process.stdin.pause();});
