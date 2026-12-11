import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import {pool} from '../config/database.js';
import {JWT_SECRET} from '../config/seguridad.js';
import {crearRouterTutor} from '../routes/tutor.js';
import {ErrorTutor} from '../services/tutorProveedor.js';
import {crearDisponibilidadTutor} from '../services/disponibilidadTutor.js';
import {estadoTutor,reservarConsulta,terminarConsulta} from '../services/tutorPersistencia.js';

const original=process.env.OPENROUTER_API_KEY;
process.env.OPENROUTER_API_KEY='credencial-de-prueba-no-enviada';
after(async()=>{if(original===undefined)delete process.env.OPENROUTER_API_KEY;else process.env.OPENROUTER_API_KEY=original;await pool.end();});
const pregunta={modulo_id:1,numero:1,mensaje:'Explícame el correo electrónico.'};
async function escenario(consultar,fn,db=pool){
 const ids=[];
 const app=express();app.use(express.json());app.use('/tutor',crearRouterTutor({db,consultar}));
 app.use((_error,_req,res,_next)=>res.status(500).json({error:'Fallo de prueba'}));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 async function alumno(){
  const correo=`tutor-test-${randomUUID()}@example.invalid`;
  const [r]=await pool.query('INSERT INTO ALUMNO(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Tutor','Prueba temporal',correo,'sin-login']);ids.push(r.insertId);
  return {id:r.insertId,token:jwt.sign({id:r.insertId,correo,rol:'alumno'},JWT_SECRET,{expiresIn:'5m'})};
 }
 const pedir=async(ruta,token,body,method=body?'POST':'GET',signal)=>{
  const r=await fetch(`http://127.0.0.1:${server.address().port}/tutor${ruta}`,{method,signal,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,headers:r.headers,data:await r.json()};
 };
 try{await fn({alumno,pedir});}finally{
  server.closeAllConnections();await new Promise(r=>server.close(r));
  for(const id of ids)await pool.query('DELETE FROM ALUMNO WHERE alumno_id=?',[id]);
 }
}
function pendiente(){let resolver;const promesa=new Promise(r=>{resolver=r;});return {promesa,resolver};}

test('pausa del proveedor se comparte, vence y no la borra una respuesta concurrente',()=>{
 let ahora=0;const d=crearDisponibilidadTutor({ahora:()=>ahora});
 d.fallo(Object.assign(new ErrorTutor('CUOTA_PROVEEDOR','Cuota'),{reintentarEn:12}));
 assert.equal(d.estado().reintentar_en,12);d.exito();assert.equal(d.estado().reintentar_en,12);
 ahora=12000;assert.equal(d.estado().reintentar_en,0);d.exito();
 for(let i=0;i<2;i++)d.fallo(new ErrorTutor('CONEXION','Sin red'));
 assert.equal(d.estado().reintentar_en,0);d.fallo(new ErrorTutor('CONEXION','Sin red'));assert.equal(d.estado().reintentar_en,30);
 ahora+=30000;d.exito();d.fallo(new ErrorTutor('CONSULTA_CANCELADA','Cancelada'));assert.equal(d.estado().reintentar_en,0);
});

test('tutor rechaza exámenes, historiales excesivos y cuentas sin autorización',async()=>{
 let llamadas=0;
 await escenario(async()=>{llamadas++;return 'Respuesta';},async({alumno,pedir})=>{
  const a=await alumno();assert.equal((await pedir('/estado')).status,401);
  for(const body of [{},{...pregunta,numero:8},{...pregunta,mensaje:' '},{...pregunta,historial:[{role:'system',content:'inyectar'}]},{...pregunta,historial:Array.from({length:5},()=>({role:'user',content:'x'.repeat(5000)}))}])assert.equal((await pedir('',a.token,body)).status,400);
  for(const ruta of ['/preferencias','/valoracion/ninguna','/aprendizaje/1/1'])assert.equal((await pedir(ruta,a.token,{},'PUT')).status,400);
  const staff=jwt.sign({id:a.id,correo:'staff@example.invalid',rol:'docente'},JWT_SECRET);assert.equal((await pedir('/estado',staff)).status,403);
  assert.equal(llamadas,0);
 });
});

test('dos consultas simultáneas del mismo alumno sólo llaman una vez al proveedor',async()=>{
 const inicio=pendiente(),fin=pendiente();let llamadas=0;
 await escenario(async()=>{llamadas++;inicio.resolver();await fin.promesa;return 'Respuesta única';},async({alumno,pedir})=>{
  const a=await alumno();const primera=pedir('',a.token,pregunta);await inicio.promesa;
  try{const segunda=await pedir('',a.token,pregunta);assert.equal(segunda.status,429);assert.equal(segunda.data.codigo,'CONSULTA_EN_CURSO');assert.equal(llamadas,1);}finally{fin.resolver();}
  const r=await primera;assert.equal(r.status,200);assert.equal(r.data.respuesta,'Respuesta única');
  const [[fila]]=await pool.query('SELECT estado,pregunta,respuesta FROM consultas_tutor WHERE consulta_id=?',[r.data.consulta_id]);assert.deepEqual(fila,{estado:'respondido',pregunta:null,respuesta:null});
  assert.equal((await pedir('/estado',a.token)).data.restantes,19);
 });
});

test('desactivar el historial mientras responde impide guardar texto y no afecta otra cuenta',async()=>{
 const inicio=pendiente(),fin=pendiente();
 await escenario(async()=>{inicio.resolver();await fin.promesa;return 'Contenido privado';},async({alumno,pedir})=>{
  const a=await alumno(),b=await alumno();await pedir('/preferencias',a.token,{guardar_historial:true},'PUT');
  const solicitud=pedir('',a.token,pregunta);await inicio.promesa;
  try{assert.equal((await pedir('/preferencias',a.token,{guardar_historial:false},'PUT')).status,200);}finally{fin.resolver();}
  const r=await solicitud;assert.equal(r.status,200);
  for(const usuario of [a,b])assert.deepEqual((await pedir('/historial/1/1',usuario.token)).data.consultas,[]);
  assert.equal((await pedir('/valoracion/'+r.data.consulta_id,b.token,{valoracion:1},'PUT')).status,404);
  assert.equal((await pedir('/valoracion/'+r.data.consulta_id,a.token,{valoracion:1},'PUT')).status,200);
 });
});

test('cuota externa pausa nuevas llamadas sin consumir la cuota del alumno',async()=>{
 let llamadas=0;
 await escenario(async()=>{llamadas++;throw Object.assign(new ErrorTutor('CUOTA_PROVEEDOR','Proveedor ocupado',429),{reintentarEn:12});},async({alumno,pedir})=>{
  const a=await alumno(),b=await alumno();
  assert.equal((await pedir('',a.token,pregunta)).status,429);
  const r=await pedir('',b.token,pregunta);assert.equal(r.status,503);assert.ok(Number(r.headers.get('retry-after'))>0);assert.equal(llamadas,1);
  const estado=await pedir('/estado',a.token);assert.equal(estado.data.disponible,false);assert.equal(estado.data.restantes,20);assert.equal(estado.headers.get('cache-control'),'no-store');
 });
});

test('una limpieza fallida no pierde la respuesta guardada ni reinicia su cuota',async()=>{
 await escenario(async()=> 'Conservada',async({alumno,pedir})=>{
  const a=await alumno();await pedir('/preferencias',a.token,{guardar_historial:true},'PUT');
  const r=await pedir('',a.token,pregunta);assert.equal(r.status,200);
  // Incluso una finalización repetida no puede sobrescribir una respuesta final.
  await terminarConsulta(pool,r.data.consulta_id,{estado:'fallido'});
  const historial=await pedir('/historial/1/1',a.token);assert.equal(historial.data.consultas[0].respuesta,'Conservada');
  assert.equal((await estadoTutor(pool,a.id)).restantes,19);
 },{getConnection:()=>pool.getConnection(),query:(sql,params)=>sql.startsWith('UPDATE consultas_tutor SET pregunta=NULL,respuesta=NULL WHERE creado_en')?Promise.reject(Object.assign(new Error('Limpieza simulada'),{code:'SIMULADO'})):pool.query(sql,params)});
});

test('límite diario y reservas abandonadas se calculan sin bloquear indefinidamente',async()=>{
 await escenario(async()=> 'No usada',async({alumno})=>{
  const a=await alumno();
  for(let n=0;n<20;n++)await pool.query("INSERT INTO consultas_tutor(consulta_id,alumno_id,modulo_id,numero,modo,estado,creado_en) VALUES(?,?,1,1,'explicar','respondido',DATE_SUB(NOW(),INTERVAL 1 MINUTE))",[randomUUID(),a.id]);
  const limite=await reservarConsulta(pool,{id:a.id,modulo:1,numero:1,modo:'explicar'});assert.equal(limite.codigo,'LIMITE_ALUMNO');
  await pool.query("UPDATE consultas_tutor SET estado='pendiente',creado_en=DATE_SUB(NOW(),INTERVAL 1 MINUTE) WHERE alumno_id=?",[a.id]);
  const reserva=await reservarConsulta(pool,{id:a.id,modulo:1,numero:1,modo:'explicar'});assert.ok(reserva.consulta_id);assert.equal((await estadoTutor(pool,a.id)).restantes,19);
 });
});


test('la capacidad global rechaza exceso y queda disponible al finalizar',async()=>{
 const todos=pendiente(),fin=pendiente();let llamadas=0;
 await escenario(async()=>{if(++llamadas===3)todos.resolver();await fin.promesa;return 'Respuesta';},async({alumno,pedir})=>{
  const cuentas=await Promise.all(Array.from({length:4},()=>alumno()));
  const primeras=cuentas.slice(0,3).map(a=>pedir('',a.token,pregunta));await todos.promesa;
  try{const exceso=await pedir('',cuentas[3].token,pregunta);assert.equal(exceso.status,429);assert.equal(exceso.data.codigo,'TUTOR_OCUPADO');assert.equal(llamadas,3);}finally{fin.resolver();}
  assert.ok((await Promise.all(primeras)).every(r=>r.status===200));
  assert.equal((await pedir('',cuentas[3].token,pregunta)).status,200);
 });
});

test('cerrar la petición cancela el proveedor y libera la reserva',async()=>{
 const inicio=pendiente(),cancelada=pendiente();
 await escenario(async(_mensajes,{signal})=>{inicio.resolver();return new Promise((_resolve,reject)=>{
  signal.addEventListener('abort',()=>{cancelada.resolver();reject(new ErrorTutor('CONSULTA_CANCELADA','Cancelada',499));},{once:true});
 });},async({alumno,pedir})=>{
  const a=await alumno();const control=new AbortController();
  const solicitud=pedir('',a.token,pregunta,'POST',control.signal);const rechazada=assert.rejects(solicitud,e=>e.name==='AbortError');
  await inicio.promesa;control.abort();await rechazada;await cancelada.promesa;
  let estado;
  for(let n=0;n<100;n++){
   const [[fila]]=await pool.query('SELECT estado FROM consultas_tutor WHERE alumno_id=?',[a.id]);estado=fila?.estado;
   if(estado==='fallido')break;
   await new Promise(r=>setTimeout(r,10));
  }
  assert.equal(estado,'fallido');assert.equal((await estadoTutor(pool,a.id)).restantes,20);
 });
});

test('si falla guardar una respuesta se informa el fallo y no se consume la cuota',async()=>{
 let fallar=true;
 await escenario(async()=> 'No confirmada',async({alumno,pedir})=>{
  const a=await alumno();const r=await pedir('',a.token,pregunta);assert.equal(r.status,503);assert.equal(r.data.respuesta,undefined);
  assert.match(r.data.error,/guardar/);assert.equal((await estadoTutor(pool,a.id)).restantes,20);
 },{getConnection:()=>pool.getConnection(),query:(sql,params)=>{
  if(fallar&&sql.startsWith('UPDATE consultas_tutor c')&&params[0]==='respondido'){fallar=false;return Promise.reject(new Error('Guardado simulado'));}
  return pool.query(sql,params);
 }});
});
