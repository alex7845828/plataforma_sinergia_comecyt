import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database.js';
import authRoutes from '../routes/authRoutes.js';
import alumnoRoutes from '../routes/alumnoRoutes.js';
import certificados from '../routes/certificados.js';
import docenteRoutes from '../routes/docenteRoutes.js';
import adminRoutes from '../routes/adminRoutes.js';
import {ADMIN_USUARIO, ADMIN_VERSION} from '../config/administrador.js';
import { JWT_SECRET } from '../config/seguridad.js';

 test('Acceso canónico, sesiones compatibles y rutas retiradas', async () => {
 const app=express();const ipPrueba='prueba-'+randomUUID();app.use((req,_res,next)=>{Object.defineProperty(req,'ip',{value:ipPrueba});next();});app.use(express.json());app.use('/auth',authRoutes);app.use('/alumno',alumnoRoutes);app.use('/certificados',certificados);app.use('/docente',docenteRoutes);app.use('/admin',adminRoutes);
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const correo=`audit-${randomUUID()}@example.invalid`;let id;
 const call=(path,body,token,method='POST')=>fetch(`http://127.0.0.1:${server.address().port}${path}`,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 try {
 const [r]=await pool.query('INSERT INTO ALUMNO(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Prueba','Temporal',correo,await bcrypt.hash('Actual123!',4)]);id=r.insertId;
 await pool.query('INSERT INTO usuarios(nombre,apellido,correo,contraseña,rol) VALUES(?,?,?,?,?)',['Antiguo','Temporal',correo,await bcrypt.hash('Antigua123!',4),'alumno']);
 for(const ruta of ['/auth/login','/auth/login-universal']) {
  assert.equal((await call(ruta,{correo,contraseña:'Antigua123!'})).status,401);
  const res=await call(ruta,{correo:' '+correo.toUpperCase()+' ',contraseña:'Actual123!'});assert.equal(res.status,200);
  const data=await res.json();const claims=jwt.verify(data.token,JWT_SECRET);assert.equal(claims.id,id);assert.ok(claims.exp);
  assert.equal((await call('/alumno/datos',{},data.token)).status,200);
  const sesion=await call('/auth/sesion',null,data.token,'GET');assert.equal(sesion.status,200);const identidad=await sesion.json();assert.equal(identidad.role,'alumno');assert.equal(identidad.user.id,id);
 }
 for(const ruta of ['fix-docente','fix-admin','fix-saul'])assert.equal((await call('/auth/'+ruta,null,null,'GET')).status,410);
 assert.equal((await call('/auth/registrar',{nombre:{},apellido:'Prueba',correo,contraseña:123,rol:'alumno'})).status,400);
 const [[admin]]=await pool.query('SELECT admin_id FROM ADMINISTRADOR WHERE usuario=?',[ADMIN_USUARIO]);
 const adminToken=jwt.sign({id:admin.admin_id,correo:ADMIN_USUARIO,rol:'admin',adminVersion:ADMIN_VERSION},JWT_SECRET);
 const base={nombre:'Prueba',apellido:'Temporal',correo,contraseña:'Actual123!',rol:'alumno'};
 for(const cambio of [{correo:'no-es-correo'},{nombre:'x'.repeat(101)},{apellido:'x'.repeat(101)},{contraseña:'123'},{contraseña:'á'.repeat(37)},{telefono:{}},{telefono:'1'.repeat(21)}]) {
  for(const ruta of ['/auth/registrar','/alumno/registrar']) assert.equal((await call(ruta,{...base,...cambio})).status,400);
  for(const ruta of ['/admin/alumnos','/admin/docentes']) assert.equal((await call(ruta,{...base,...cambio},adminToken)).status,400);
 }
 const docenteBorrado=jwt.sign({id:2147483647,correo:'ausente@example.invalid',rol:'docente'},JWT_SECRET);
 for(const ruta of ['/panel','/usuarios','/calificaciones','/certificados']) assert.equal((await call('/docente'+ruta,null,docenteBorrado,'GET')).status,401);
 for(const rol of ['alumno','docente']) {
  const temporal=`registro-${randomUUID()}@example.invalid`;
  try {
   if(rol==='docente'){assert.equal((await call('/auth/registrar',{...base,correo:temporal,rol})).status,403);await pool.query('INSERT INTO DOCENTE(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Prueba','Temporal',temporal,await bcrypt.hash(base.contraseña,4)]);}else assert.equal((await call('/auth/registrar',{...base,correo:temporal,rol})).status,200);
   const acceso=await call('/auth/login',{correo:temporal,contraseña:base.contraseña});assert.equal(acceso.status,200);
   const recuperacion=await call('/auth/recuperacion',{correo:temporal});assert.equal(recuperacion.status,202);
   const desconocida=await call('/auth/recuperacion',{correo:'ausente-'+randomUUID()+'@example.invalid'});assert.deepEqual(await recuperacion.json(),await desconocida.json());
   await call('/auth/recuperacion',{correo:temporal});
   const [[solicitudes]]=await pool.query('SELECT COUNT(*) total FROM recuperaciones_acceso WHERE correo=? AND rol=?',[temporal,rol]);assert.equal(solicitudes.total,1);
   const sesion=await acceso.json();assert.equal(sesion.role,rol);
   if(rol==='docente') assert.equal((await call('/docente/panel',null,sesion.token,'GET')).status,200);
  } finally {await pool.query('DELETE FROM recuperaciones_acceso WHERE correo=?',[temporal]);await pool.query('DELETE FROM '+(rol==='alumno'?'ALUMNO':'DOCENTE')+' WHERE correo=?',[temporal]);}
 }
 const correoLegacy=`legacy-${randomUUID()}@example.invalid`;
 try {
  const r=await call('/alumno/registrar',{...base,correo:' '+correoLegacy.toUpperCase()+' '});assert.equal(r.status,201);
  const data=await r.json();assert.equal(data.correo,correoLegacy);
  const [[cantidad]]=await pool.query('SELECT COUNT(*) AS total FROM progreso_modulos WHERE correo=?',[correoLegacy]);
  const [[catalogo]]=await pool.query('SELECT COUNT(*) AS total FROM MODULO');assert.equal(cantidad.total,catalogo.total);
  assert.equal((await call('/auth/login',{correo:correoLegacy,contraseña:base.contraseña,rol:'alumno'})).status,200);
 } finally {await pool.query('DELETE FROM progreso_modulos WHERE correo=?',[correoLegacy]);await pool.query('DELETE FROM ALUMNO WHERE correo=?',[correoLegacy]);}
 const falso=jwt.sign({id:id+100000,correo,rol:'alumno'},JWT_SECRET);
 assert.equal((await call('/certificados/generar',{modulo_id:1},falso)).status,401);
 } finally {
 await pool.query('DELETE FROM usuarios WHERE correo=?',[correo]);
 if(id)await pool.query('DELETE FROM ALUMNO WHERE alumno_id=? AND correo=?',[id,correo]);
 server.closeAllConnections();await new Promise(r=>server.close(r));await pool.end();
 }
});
