import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database.js';
import adminRoutes from '../routes/adminRoutes.js';
import docenteRoutes from '../routes/docenteRoutes.js';
import alumnoRoutes from '../routes/alumnoRoutes.js';
import { ADMIN_USUARIO, ADMIN_VERSION } from '../config/administrador.js';
import { construirInforme } from '../services/informeAdmin.js';
import { actualizarAlumno, eliminarAlumno, eliminarDocente } from '../services/gestionAlumnos.js';

const app=express(); app.use(express.json());
app.use('/api/admin',adminRoutes); app.use('/api/docente',docenteRoutes); app.use('/api/alumno',alumnoRoutes);
app.use((error,req,res,next)=>res.status(500).json({error:error.message}));
const server=app.listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r));
const firmar=user=>jwt.sign(user,process.env.JWT_SECRET||'secreto_temporal');
async function get(ruta,token) {
 const res=await fetch(`http://127.0.0.1:${server.address().port}${ruta}`,{headers:token?{Authorization:`Bearer ${token}`}:{}});
 return {status:res.status,data:await res.json()};
}

test('Datos, avance, permisos e integridad del administrador', async t=>{
 let docenteTemporal;
 try {
  const [[cantidadDocentes]]=await pool.query('SELECT COUNT(*) AS total FROM DOCENTE');
  if (!cantidadDocentes.total) {const [temporal]=await pool.query('INSERT INTO DOCENTE(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Prueba','Temporal',`suite-${randomUUID()}@example.invalid`,'hash-no-login']);docenteTemporal=temporal.insertId;}
  const [[admin]]=await pool.query('SELECT admin_id FROM ADMINISTRADOR WHERE usuario=?',[ADMIN_USUARIO]);
  const token=firmar({id:admin.admin_id,correo:ADMIN_USUARIO,rol:'admin',adminVersion:ADMIN_VERSION});
  const [alumnos]=await pool.query('SELECT alumno_id,correo FROM ALUMNO ORDER BY alumno_id');
  await t.test('los contadores coinciden con MySQL y las rutas equivalentes',async()=>{
   const {status,data}=await get('/api/admin/dashboard-resumen',token); assert.equal(status,200);
   for(const [campo,tabla] of [['totalAlumnos','ALUMNO'],['totalDocentes','DOCENTE'],['totalModulos','MODULO'],['totalCertificados','CERTIFICADO']]) {
    const [[fila]]=await pool.query(`SELECT COUNT(*) AS total FROM ${tabla}`);assert.equal(data[campo],fila.total);
   }
   const alternativo=(await get('/api/admin/dashboard',token)).data;
   assert.equal(alternativo.totalAlumnos,data.totalAlumnos);assert.ok(data.actualizado_en);assert.equal(data.resumenContenidos.length,data.totalModulos);
  });
  await t.test('listas y detalle coinciden con el avance que consulta cada alumno',async()=>{
   const principal=await get('/api/admin/alumnos',token);const alternativo=await get('/api/admin/alumnos-progreso',token);
   assert.equal(principal.status,200);assert.deepEqual(principal.data,alternativo.data);
   for(const alumno of alumnos){
    const propio=await get('/api/alumno/progreso',firmar({id:alumno.alumno_id,correo:alumno.correo,rol:'alumno'}));assert.equal(propio.status,200);
    const listado=principal.data.find(a=>a.alumno_id===alumno.alumno_id);
    assert.equal(listado.progreso_general,propio.data.estadisticas.porcentaje_general);
    assert.equal(listado.contenidos_completados,propio.data.estadisticas.contenidos_completados);
    const detalle=await get(`/api/admin/alumno/${alumno.alumno_id}/progreso`,token);assert.equal(detalle.status,200);
    for(const m of detalle.data){const original=propio.data.modulos.find(p=>p.modulo_id===m.modulo_id);assert.equal(m.progreso_actual,original.progreso_actual);assert.equal(m.porcentaje,original.porcentaje);}
   }
   assert.equal((await get('/api/admin/alumno/0/progreso',token)).status,404);
  });
  await t.test('el avance de los cursos mide lecciones y alumnos con actividad',async()=>{
   const modulos=await get('/api/admin/modulos',token);assert.equal(modulos.status,200);
   const detalles=await Promise.all(alumnos.map(a=>get(`/api/admin/alumno/${a.alumno_id}/progreso`,token)));
   for(const m of modulos.data){
    const actividad=detalles.map(d=>d.data.find(p=>p.modulo_id===m.modulo_id)).filter(p=>p.progreso_actual>0);
    assert.equal(m.total_alumnos,actividad.length);
    const esperado=actividad.length?Math.round(actividad.reduce((s,p)=>s+p.progreso_actual*100/p.total_contenidos,0)/actividad.length*10)/10:0;
    assert.equal(m.progreso_promedio,esperado);
   }
  });
  await t.test('devuelve teléfonos reales y el título del curso en los certificados',async()=>{
   const docentes=await get('/api/admin/docentes',token);assert.equal(docentes.status,200);
   const [originales]=await pool.query('SELECT docente_id,telefono FROM DOCENTE');
   for(const original of originales)assert.equal(docentes.data.find(d=>d.docente_id===original.docente_id).telefono,original.telefono);
   const certificados=await get('/api/docente/certificados',token);assert.equal(certificados.status,200);assert.ok(certificados.data.every(c=>typeof c.titulo_modulo==='string'));
  });
  await t.test('rechaza consultas sin sesión y con rol de alumno; permite docente y administrador',async()=>{
   const alumno=firmar({id:1,rol:'alumno',correo:'sin-permiso@example.invalid'});
   const [[docente]]=await pool.query('SELECT docente_id,correo FROM DOCENTE LIMIT 1');
   const docenteToken=firmar({id:docente.docente_id,correo:docente.correo,rol:'docente'});
   for(const ruta of ['/api/admin/dashboard-resumen','/api/admin/alumnos','/api/admin/modulos','/api/docente/usuarios','/api/docente/certificados']){
    assert.equal((await get(ruta)).status,401);assert.equal((await get(ruta,alumno)).status,403);
   }
   assert.equal((await get('/api/docente/usuarios',docenteToken)).status,200);
   assert.equal((await get('/api/admin/alumnos',docenteToken)).status,403);
  });
  await t.test('editar y eliminar usan rutas válidas y no reportan éxito si no existe el registro',async()=>{
   for(const entidad of ['alumnos','docentes']) {
    for(const method of ['PUT','DELETE']) {
     const res=await fetch(`http://127.0.0.1:${server.address().port}/api/admin/${entidad}/0`,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(method==='PUT'?{body:JSON.stringify({nombre:'Prueba',apellido:'Temporal',correo:'no-existe@example.invalid'})}:{})});
     assert.equal(res.status,404);
    }
   }
  });
  await t.test('deduplica lecciones, excluye datos huérfanos y admite avance antiguo',()=>{
   const informe=construirInforme({alumnos:[{alumno_id:1,correo:'uno@example.invalid',nombre:'Uno',apellido:''}],docentes:[],modulos:[{modulo_id:1,titulo:'Prueba',total_contenidos:8},{modulo_id:2,titulo:'Otro',total_contenidos:4}],contenidos:[],completados:[{correo:'uno@example.invalid',modulo_id:1,contenido_id:1},{correo:'uno@example.invalid',modulo_id:1,contenido_id:1},{correo:'uno@example.invalid',modulo_id:1,contenido_id:99},{correo:'huérfano@example.invalid',modulo_id:1,contenido_id:1}],guardados:[{correo:'uno@example.invalid',modulo_id:1,progreso_actual:8},{correo:'uno@example.invalid',modulo_id:2,progreso_actual:50}],certificados:[]});
   assert.equal(informe.detalles.get(1)[0].progreso_actual,1);assert.equal(informe.detalles.get(1)[1].progreso_actual,2);assert.equal(informe.alumnos[0].progreso_general,25);assert.equal(informe.modulos[0].total_alumnos,1);
  });
  await t.test('cambiar correo conserva lecciones y avance; un fallo revierte todos los cambios',async()=>{
   const db=await pool.getConnection();
   try{
    await db.beginTransaction();
    const correo=`auditoria-${randomUUID()}@example.invalid`;
    const nuevo=`auditoria-${randomUUID()}@example.invalid`;
    const [insert]=await db.query('INSERT INTO ALUMNO(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Auditoría','Temporal',correo,'hash-de-prueba']);
    await db.query('INSERT INTO progreso_modulos(correo,modulo_id,progreso_actual) VALUES(?,?,?)',[correo,1,2]);
    await db.query('INSERT INTO contenidos_completados(correo,modulo_id,contenido_id) VALUES(?,?,?)',[correo,1,1]);
    await db.query('SAVEPOINT antes');
    const fallar={query:(sql,args)=>{if(sql.startsWith('INSERT INTO progreso_modulos'))throw new Error('Fallo simulado');return db.query(sql,args);}};
    await assert.rejects(()=>actualizarAlumno(fallar,insert.insertId,{nombre:'Prueba',apellido:'Temporal',correo:nuevo}));
    await db.query('ROLLBACK TO SAVEPOINT antes');
    const [[original]]=await db.query('SELECT correo FROM ALUMNO WHERE alumno_id=?',[insert.insertId]);assert.equal(original.correo,correo);
    const cambio=await actualizarAlumno(db,insert.insertId,{nombre:'Prueba',apellido:'Temporal',correo:nuevo});assert.equal(cambio.status,200);
    for(const tabla of ['progreso_modulos','contenidos_completados']){const [[c]]=await db.query(`SELECT COUNT(*) AS total FROM ${tabla} WHERE correo=?`,[nuevo]);assert.equal(c.total,1);}
    await db.query('ROLLBACK TO SAVEPOINT antes');
    const borrar=await eliminarAlumno(db,insert.insertId);assert.equal(borrar.status,200);
    for(const tabla of ['progreso_modulos','contenidos_completados']){const [[c]]=await db.query(`SELECT COUNT(*) AS total FROM ${tabla} WHERE correo=?`,[correo]);assert.equal(c.total,0);}
    await db.query('ROLLBACK TO SAVEPOINT antes');
    const [[c]]=await db.query('SELECT COUNT(*) AS total FROM ALUMNO WHERE alumno_id=?',[insert.insertId]);assert.equal(c.total,1);
   } finally {await db.rollback();db.release();}
  });
  await t.test('eliminar docente conserva el historial académico vinculado',async()=>{
   const db=await pool.getConnection();
   try{
    await db.beginTransaction();
    const [d]=await db.query('INSERT INTO DOCENTE(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Auditoría','Temporal',`auditoria-${randomUUID()}@example.invalid`,'hash-de-prueba']);
    await db.query('SAVEPOINT docente');
    assert.equal((await eliminarDocente(db,d.insertId)).status,200);
    await db.query('ROLLBACK TO SAVEPOINT docente');
    const [e]=await db.query('INSERT INTO EVALUACION(modulo_id,docente_id,titulo,puntaje) VALUES(?,?,?,?)',[1,d.insertId,'Evaluación temporal',100]);
    assert.equal((await eliminarDocente(db,d.insertId)).status,409);
    const [[existe]]=await db.query('SELECT COUNT(*) AS total FROM EVALUACION WHERE evaluacion_id=?',[e.insertId]);assert.equal(existe.total,1);
   } finally {await db.rollback();db.release();}
  });
 } finally {server.closeAllConnections();await new Promise(r=>server.close(r));if(docenteTemporal)await pool.query('DELETE FROM DOCENTE WHERE docente_id=?',[docenteTemporal]);await pool.end();}
});
