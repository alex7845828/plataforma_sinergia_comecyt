import test from 'node:test';
import assert from 'node:assert/strict';
import {consultarTutor} from '../services/tutorProveedor.js';
const opciones=fetchImpl=>({fetchImpl,timeoutMs:30,apiKey:'prueba-no-real'});
test('devuelve solo contenido visible',async()=>{assert.equal(await consultarTutor([],opciones(async()=>({ok:true,json:async()=>({choices:[{message:{content:' Respuesta '}}]})}))), 'Respuesta');});
test('proveedor sin respuesta termina dentro del límite',async()=>{await assert.rejects(consultarTutor([],opciones(()=>new Promise(()=>{}))),e=>e.codigo==='TIEMPO_AGOTADO'&&e.status===504);});
test('cuerpo que no termina también tiene límite',async()=>{await assert.rejects(consultarTutor([],opciones(async()=>({ok:true,json:()=>new Promise(()=>{})}))),e=>e.codigo==='TIEMPO_AGOTADO');});
test('razonamiento sin texto no se presenta como éxito',async()=>{await assert.rejects(consultarTutor([],opciones(async()=>({ok:true,json:async()=>({choices:[{message:{content:null,reasoning:'interno'}}]})}))),e=>e.codigo==='RESPUESTA_VACIA');});
test('cuota agotada tiene un mensaje accionable',async()=>{await assert.rejects(consultarTutor([],opciones(async()=>({ok:false,status:429}))),e=>e.status===429&&e.codigo==='CUOTA_PROVEEDOR');});
