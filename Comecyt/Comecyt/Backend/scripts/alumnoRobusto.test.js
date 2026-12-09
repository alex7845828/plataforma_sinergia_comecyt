import { eliminarAlumno } from "../services/gestionAlumnos.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database.js';
import alumnoRoutes from '../routes/alumnoRoutes.js';
import experienciaRoutes from '../routes/experiencia.js';
import { evaluacionGuiada } from '../services/evaluacionesGuiadas.js';
import { registrarIntento, ampliarIntento } from '../services/intentosEvaluacion.js';
import { describirEstadoCurso } from '../services/estadoCurso.js';

const app=express();app.use(express.json());app.use('/api/alumno',alumnoRoutes);app.use('/api/experiencia',experienciaRoutes);
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const firmar=user=>jwt.sign(user,process.env.JWT_SECRET||'secreto_temporal');
async function request(ruta,token,body,extra={}){const r=await fetch(`http://127.0.0.1:${server.address().port}/api/alumno${ruta}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}) ,...extra},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
async function requestRepaso(ruta,token,body){const r=await fetch(`http://127.0.0.1:${server.address().port}/api/experiencia${ruta}`,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
async function fixture(fn,moduloId=1){const db=await pool.getConnection();try{await db.beginTransaction();const correo=`prueba-${randomUUID()}@example.invalid`;const [a]=await db.query('INSERT INTO ALUMNO(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Prueba','Temporal',correo,'hash-no-login']);const examen=evaluacionGuiada(moduloId);for(let n=1;n<examen.numero;n++)await db.query('INSERT INTO contenidos_completados(correo,modulo_id,contenido_id) VALUES(?,?,?)',[correo,moduloId,n]);const contexto={alumnoId:a.insertId,correo,moduloId,respuestas:examen.preguntas.map(p=>p[2]),solicitudId:randomUUID()};await fn(db,contexto,examen);}finally{await db.rollback();db.release();}}

test('Alumno: propiedad, evaluación verificable, reintentos y vista previa',async t=>{
 try{
  async function huella(){const datos=[];for(const tabla of ['ALUMNO','DOCENTE','RESULTADO','CERTIFICADO','contenidos_completados','progreso_modulos','intentos_evaluacion','ampliaciones_evaluacion']){const [r]=await pool.query(`SELECT * FROM ${tabla}`);datos.push(r);}return createHash('sha256').update(JSON.stringify(datos)).digest('hex');}
  const antes=await huella();
  const [alumnos]=await pool.query('SELECT alumno_id,correo FROM ALUMNO ORDER BY alumno_id');
  const a=alumnos[0];const token=firmar({id:a.alumno_id,correo:a.correo,rol:'alumno'});
  await t.test('abre todos los cursos y sus lecciones en vista previa sin alterar el avance',async()=>{
   const progreso=await request('/progreso',token);assert.equal(progreso.status,200);
   for(const modulo of progreso.data.modulos){
    const primera=await request(`/modulo/${modulo.modulo_id}/contenido/1`,token);
    assert.equal(primera.status,200);assert.equal(primera.data.completado,modulo.contenidos_completados.includes(1));
    for(let numero=1;numero<=modulo.total_contenidos;numero++){
     const r=await request(`/modulo/${modulo.modulo_id}/contenido/${numero}`,token,null,{'X-Agora-Vista-Previa':'1'});
     assert.equal(r.status,200);assert.equal(r.data.vista_previa,true);
     assert.equal(r.data.completado,modulo.contenidos_completados.includes(numero));
    }
   }
  });
  await t.test('las diez evaluaciones se califican en el servidor y no revelan las respuestas',async()=>{
   for(const id of [1,2,3,4,6,7,8,9,10,11]){
    const examen=evaluacionGuiada(id);assert.ok(examen);assert.equal(examen.preguntas.length,15);
    assert.ok(examen.preguntas.every(([q,opciones,correcta])=>q.length>0&&Number.isInteger(correcta)&&opciones[correcta]));
    const r=await request(`/modulo/${id}/evaluacion`,token,null,{'X-Agora-Vista-Previa':'1'});assert.equal(r.status,200);
    assert.ok(r.data.preguntas.every(p=>!('correcta' in p)&&Object.keys(p).length===2));
   }
  });
  await t.test('consulta y edición están protegidas y el cuerpo no elige al propietario',async()=>{
   for(const ruta of ['/datos','/actualizar','/password'])assert.equal((await request(ruta,null,{})).status,401);
   const r=await request('/datos',token,{correo:alumnos[1].correo,alumno_id:alumnos[1].alumno_id});assert.equal(r.status,200);assert.equal(r.data.alumno.alumno_id,a.alumno_id);
   const predeterminada=jwt.sign({id:a.alumno_id,correo:a.correo,rol:'alumno'},'secreto_temporal');assert.equal((await request('/datos',predeterminada,{})).status,403);
   const staff=firmar({id:a.alumno_id,correo:a.correo,rol:'docente'});assert.equal((await request('/datos',staff,{})).status,403);
   const viejo=firmar({id:a.alumno_id,correo:'no-existe@example.invalid',rol:'alumno'});assert.equal((await request('/progreso',viejo)).status,401);
   assert.equal((await request('/password',token,{alumno_id:alumnos[1].alumno_id,nueva_contrasena:'NoSeGuarda123'})).status,400);
   assert.equal((await request('/password',token,{password_actual:randomUUID(),nueva_contrasena:'NoSeGuarda123'})).status,401);
  });
  await t.test('las rutas antiguas no aceptan puntajes fabricados ni borran intentos',async()=>{
   for(const ruta of ['/evaluacion/resultado','/evaluacion/guardar','/evaluacion/reiniciar'])assert.equal((await request(ruta,token,{evaluacion_id:1,puntaje:15})).status,410);
  });
  await t.test('el memorama se registra, se consulta y el reenvío no duplica el logro',async()=>{
   const evento_id=randomUUID();
   const practica={evento_id,modulo_id:1,actividad:'memorama',nivel:'guiado'};
   try{
    assert.equal((await requestRepaso('/repaso',null)).status,401);
    assert.equal((await requestRepaso('/repaso',firmar({id:a.alumno_id,correo:a.correo,rol:'docente'}),practica)).status,403);
    assert.equal((await requestRepaso('/repaso',token,{...practica,modulo_id:999})).status,400);
    const primero=await requestRepaso('/repaso',token,practica);
    assert.equal(primero.status,201);
    assert.equal(primero.data.guardado,true);
    const repetido=await requestRepaso('/repaso',token,practica);
    assert.equal(repetido.status,200);
    assert.equal(repetido.data.repetido,true);
    assert.equal((await requestRepaso('/repaso',token,{...practica,actividad:'sopa'})).status,409);
    const historial=await requestRepaso('/repaso',token);
    assert.equal(historial.status,200);
    assert.ok(historial.data.actividades.some(item=>item.modulo_id===1&&item.actividad==='memorama'));
    const [[conteo]]=await pool.query('SELECT COUNT(*) AS total FROM practica_alumno WHERE evento_id=?',[evento_id]);
    assert.equal(conteo.total,1);
   }finally{
    await pool.query('DELETE FROM practica_alumno WHERE evento_id=?',[evento_id]);
   }
  });
  await t.test('calificación y avance se guardan juntos; un reenvío idéntico no duplica el intento',async()=>fixture(async(db,c,e)=>{
   const r=await registrarIntento(db,c);assert.equal(r.status,200);assert.equal(r.puntaje,e.puntajeMaximo);assert.equal(r.aprobado,true);assert.equal(r.intentos,1);
   const otra=await registrarIntento(db,c);assert.equal(otra.status,200);assert.equal(otra.repetido,true);assert.equal(otra.intentos,1);
   const [[n]]=await db.query('SELECT COUNT(*) AS total FROM contenidos_completados WHERE correo=? AND modulo_id=?',[c.correo,c.moduloId]);assert.equal(n.total,e.numero);
   const [[p]]=await db.query('SELECT progreso_actual FROM progreso_modulos WHERE correo=? AND modulo_id=?',[c.correo,c.moduloId]);assert.equal(p.progreso_actual,e.numero);
   const cambiada=await registrarIntento(db,{...c,respuestas:c.respuestas.map((x,i)=>(x+1)%e.preguntas[i][1].length)});assert.equal(cambiada.status,409);
  }));
  await t.test('el límite de intentos se aplica en el servidor y conserva el historial',async()=>fixture(async(db,c,e)=>{
   const respuestas=e.preguntas.map(p=>(p[2]+1)%p[1].length);
   for(let i=0;i<e.maxIntentos;i++){const r=await registrarIntento(db,{...c,respuestas,solicitudId:randomUUID()});assert.equal(r.status,200);assert.equal(r.aprobado,false);}
   assert.equal((await registrarIntento(db,{...c,respuestas,solicitudId:randomUUID()})).status,409);
   const [[n]]=await db.query('SELECT COUNT(*) AS total FROM RESULTADO WHERE alumno_id=?',[c.alumnoId]);assert.equal(n.total,e.maxIntentos);
  },2));
  await t.test('una revisión autorizada amplía el límite sin borrar resultados y registra al responsable',async()=>fixture(async(db,c,e)=>{
   const respuestas=e.preguntas.map(p=>(p[2]+1)%p[1].length);
   for(let i=0;i<e.maxIntentos;i++)await registrarIntento(db,{...c,respuestas,solicitudId:randomUUID()});
   const revisado=await ampliarIntento(db,{alumnoId:c.alumnoId,moduloId:c.moduloId,responsable:'docente@ejemplo.invalid',rol:'docente',motivo:'Repaso y revisión de los contenidos previos.'});
   assert.equal(revisado.status,200);assert.equal(revisado.max_intentos,e.maxIntentos+1);
   assert.equal((await ampliarIntento(db,{alumnoId:c.alumnoId,moduloId:c.moduloId,responsable:'docente@ejemplo.invalid',rol:'docente',motivo:'Repaso y revisión de los contenidos previos.'})).status,409);
   const aprobado=await registrarIntento(db,{...c,solicitudId:randomUUID()});assert.equal(aprobado.status,200);assert.equal(aprobado.aprobado,true);
   const [[conteo]]=await db.query('SELECT COUNT(*) AS total FROM RESULTADO WHERE alumno_id=?',[c.alumnoId]);assert.equal(conteo.total,e.maxIntentos+1);
   const [[registro]]=await db.query('SELECT responsable,motivo FROM ampliaciones_evaluacion WHERE alumno_id=?',[c.alumnoId]);assert.equal(registro.responsable,'docente@ejemplo.invalid');assert.ok(registro.motivo.length>10);
  },2));
  await t.test('un fallo transaccional no deja una calificación sin el avance correspondiente',async()=>fixture(async(db,c,e)=>{
   await db.query('SAVEPOINT antes');
   const fallar={query:(sql,args)=>{if(sql.startsWith('INSERT INTO intentos_evaluacion'))throw new Error('Fallo simulado');return db.query(sql,args);}};
   await assert.rejects(()=>registrarIntento(fallar,c));await db.query('ROLLBACK TO SAVEPOINT antes');
   const [[n]]=await db.query('SELECT COUNT(*) AS total FROM RESULTADO WHERE alumno_id=?',[c.alumnoId]);assert.equal(n.total,0);
   const [[lecciones]]=await db.query('SELECT COUNT(*) AS total FROM contenidos_completados WHERE correo=?',[c.correo]);assert.equal(lecciones.total,e.numero-1);
  }));
  await t.test('se rechaza la evaluación si falta cualquier lección anterior',async()=>fixture(async(db,c)=>{
   await db.query('DELETE FROM contenidos_completados WHERE correo=? AND contenido_id=2',[c.correo]);
   assert.equal((await registrarIntento(db,c)).status,403);
  }));
  await t.test('la vista previa no escribe avances, resultados ni identificadores de envío',async()=>fixture(async(db,c)=>{
   const r=await registrarIntento(db,{...c,vistaPrevia:true});assert.equal(r.status,200);assert.equal(r.guardado,false);
   for(const tabla of ['RESULTADO','intentos_evaluacion']){const [[n]]=await db.query(`SELECT COUNT(*) AS total FROM ${tabla} WHERE alumno_id=?`,[c.alumnoId]);assert.equal(n.total,0);}
   const previo=await request('/progreso/actualizar',token,{modulo_id:1,contenido_id:1},{'X-Agora-Vista-Previa':'1'});assert.equal(previo.status,200);assert.equal(previo.data.guardado,false);
  }));
  await t.test('las inconsistencias se señalan sin completar lecciones ni invalidar constancias',()=>{
   const lecciones=new Set([1,2,3,4,6]);const estado=describirEstadoCurso(lecciones,6,true,true);
   assert.equal(estado.requiere_revision,true);assert.deepEqual(estado.lecciones_pendientes,[5]);assert.equal(estado.constancia_emitida,true);assert.equal(lecciones.size,5);
   assert.equal(describirEstadoCurso(new Set([1,2]),2,true,false).estado,'acreditado');
  });
  await t.test('dos peticiones simultáneas respetan el límite y un UUID concurrente cuenta una sola vez',async()=>{
   const db=await pool.getConnection();let id;const correo=`concurrencia-${randomUUID()}@example.invalid`;
   try{
    await db.beginTransaction();
    const [r]=await db.query('INSERT INTO ALUMNO(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Prueba','Concurrencia',correo,'hash-no-login']);id=r.insertId;
    for(const modulo of [2,3])for(let n=1;n<evaluacionGuiada(modulo).numero;n++)await db.query('INSERT INTO contenidos_completados(correo,modulo_id,contenido_id) VALUES(?,?,?)',[correo,modulo,n]);
    await db.query('INSERT INTO RESULTADO(alumno_id,evaluacion_id,puntaje) VALUES(?,?,?)',[id,2,0]);await db.commit();
    const sesion=firmar({id,correo,rol:'alumno'});
    const malas=modulo=>evaluacionGuiada(modulo).preguntas.map(p=>(p[2]+1)%p[1].length);
    const resultados=await Promise.all([1,2].map(()=>request('/modulo/2/evaluacion',sesion,{respuestas:malas(2),solicitud_id:randomUUID()})));
    assert.deepEqual(resultados.map(r=>r.status).sort(),[200,409]);
    const solicitud_id=randomUUID();
    const repetidos=await Promise.all([1,2].map(()=>request('/modulo/3/evaluacion',sesion,{respuestas:malas(3),solicitud_id})));
    assert.ok(repetidos.every(r=>r.status===200));assert.ok(repetidos.some(r=>r.data.repetido));
    const [[conteo]]=await pool.query('SELECT COUNT(*) AS total FROM RESULTADO WHERE alumno_id=? AND evaluacion_id=3',[id]);assert.equal(conteo.total,1);
   }finally{
    await db.rollback();
    if(id){const [[fila]]=await db.query('SELECT correo FROM ALUMNO WHERE alumno_id=?',[id]);assert.equal(fila?.correo,correo);await db.beginTransaction();await eliminarAlumno(db,id);await db.commit();}
    db.release();
   }
  });
  await t.test('los registros reales conservan su contenido tras las pruebas transaccionales',async()=>{
   assert.equal(await huella(),antes);
  });
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));await pool.end();}
});
