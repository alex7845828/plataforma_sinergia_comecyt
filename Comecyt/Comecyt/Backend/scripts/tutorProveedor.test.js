import test from 'node:test';
import assert from 'node:assert/strict';
import {consultarTutor} from '../services/tutorProveedor.js';
const opciones=fetchImpl=>({fetchImpl,timeoutMs:30,apiKey:'prueba-no-real'});
test('devuelve solo contenido visible',async()=>{assert.equal(await consultarTutor([],opciones(async()=>({ok:true,json:async()=>({choices:[{message:{content:' Respuesta '}}]})}))), 'Respuesta');});
test('proveedor sin respuesta termina dentro del límite',async()=>{await assert.rejects(consultarTutor([],opciones(()=>new Promise(()=>{}))),e=>e.codigo==='TIEMPO_AGOTADO'&&e.status===504);});
test('cuerpo que no termina también tiene límite',async()=>{await assert.rejects(consultarTutor([],opciones(async()=>({ok:true,json:()=>new Promise(()=>{})}))),e=>e.codigo==='TIEMPO_AGOTADO');});
test('razonamiento sin texto no se presenta como éxito',async()=>{await assert.rejects(consultarTutor([],opciones(async()=>({ok:true,json:async()=>({choices:[{message:{content:null,reasoning:'interno'}}]})}))),e=>e.codigo==='RESPUESTA_VACIA');});
test('cuota agotada se comunica sin gastar un reintento', async () => {
 let llamadas = 0;
 await assert.rejects(consultarTutor([], opciones(async () => {
  llamadas++;
  return { ok: false, status: 429 };
 })), error => error.status === 429 && error.codigo === 'CUOTA_PROVEEDOR');
 assert.equal(llamadas, 1);
});
const visible=texto=>({ok:true,json:async()=>({choices:[{message:{content:texto}}]})});
test('modelo retirado utiliza el router gratuito',async()=>{
 const modelos=[];
 const respuesta=await consultarTutor([],{...opciones(async(_url,init)=>{modelos.push(JSON.parse(init.body).model);return modelos.length===1?{ok:false,status:404}:visible('Recuperado');}),model:'modelo/retirado:free'});
 assert.equal(respuesta,'Recuperado');assert.deepEqual(modelos,['modelo/retirado:free','openrouter/free']);
});
test('respuesta vacía reintenta una sola vez y recupera contenido',async()=>{
 let llamadas=0;assert.equal(await consultarTutor([],opciones(async()=>visible(++llamadas===1?'':'Respuesta'))),'Respuesta');assert.equal(llamadas,2);
});
test('credencial inválida no se reintenta',async()=>{
 let llamadas=0;await assert.rejects(consultarTutor([],opciones(async()=>{llamadas++;return {ok:false,status:401};})),e=>e.codigo==='CONFIGURACION_PROVEEDOR');assert.equal(llamadas,1);
});
test('errores dentro de HTTP 200 conservan el diagnóstico',async()=>{
 await assert.rejects(consultarTutor([],opciones(async()=>({ok:true,json:async()=>({error:{code:429}})}))),e=>e.codigo==='CUOTA_PROVEEDOR');
});
test('fallos de red no filtran detalles y tienen reintento limitado',async()=>{
 let llamadas=0;await assert.rejects(consultarTutor([],opciones(async()=>{llamadas++;throw new Error('detalle interno');})),e=>e.codigo==='CONEXION'&&!e.message.includes('interno'));assert.equal(llamadas,2);
});
test('cancela todos los intentos al vencer el plazo total',async()=>{
 const signals=[];const inicio=Date.now();await assert.rejects(consultarTutor([],opciones(async(_url,init)=>{signals.push(init.signal);return new Promise(()=>{});})),e=>e.codigo==='TIEMPO_AGOTADO');assert.ok(Date.now()-inicio<250);assert.ok(signals.every(s=>s.aborted));
});

test('cancelar una consulta aborta el proveedor sin reintentos',async()=>{
 const control=new AbortController();let llamadas=0;let senal;
 const pendiente=consultarTutor([],{apiKey:'prueba',timeoutMs:1000,signal:control.signal,fetchImpl:async(_url,opciones)=>{llamadas++;senal=opciones.signal;return new Promise(()=>{});}});
 control.abort();
 await assert.rejects(pendiente,e=>e.codigo==='CONSULTA_CANCELADA');
 assert.equal(llamadas,1);assert.equal(senal.aborted,true);
});


test('respeta el tiempo de espera del proveedor y lo limita', async () => {
 for (const [cabecera,espera] of [['12',12],['99999',300],['incorrecto',60]]) {
  await assert.rejects(consultarTutor([],opciones(async()=>({ok:false,status:429,headers:new Headers({'Retry-After':cabecera})}))),e=>e.reintentarEn===espera);
 }
});
test('el contenido parcial se identifica y cabe en el historial', async () => {
 const r=await consultarTutor([],opciones(async()=>({ok:true,json:async()=>({choices:[{finish_reason:'length',message:{content:'x'.repeat(6000)}}]})})));
 assert.ok(r.length<=5000);assert.match(r,/alcanzó su límite/);
});
test('un JSON nulo se comunica como respuesta vacía',async()=>{
 await assert.rejects(consultarTutor([],opciones(async()=>({ok:true,json:async()=>null}))),e=>e.codigo==='RESPUESTA_VACIA');
});
