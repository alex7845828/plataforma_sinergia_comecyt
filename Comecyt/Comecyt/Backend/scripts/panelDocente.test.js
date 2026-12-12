import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database.js';
import docenteRoutes from '../routes/docenteRoutes.js';
import authRoutes from '../routes/authRoutes.js';
import { ADMIN_USUARIO, ADMIN_VERSION } from '../config/administrador.js';
import { resumirCalificaciones, cargarPanelDocente } from '../services/panelDocente.js';
import { cambiarClaveDocente } from '../services/claveDocente.js';
import { consultarArchivoCertificado } from '../services/archivoCertificado.js';

const app=express();app.use(express.json());app.use('/api/docente',docenteRoutes);app.use('/api/auth',authRoutes);
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const firmar=user=>jwt.sign(user,process.env.JWT_SECRET||'secreto_temporal');
async function request(ruta,token,body,method='GET',area='docente') {
 const res=await fetch(`http://127.0.0.1:${server.address().port}/api/${area}${ruta}`,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {status:res.status,data:await res.json()};
}

test('Panel docente: cifras, promedios, archivos y cuenta',async t=>{
 let docenteTemporal;
 try{
  const [[cantidadDocentes]]=await pool.query('SELECT COUNT(*) AS total FROM DOCENTE');
  if (!cantidadDocentes.total) {const [temporal]=await pool.query('INSERT INTO DOCENTE(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Prueba','Temporal',`suite-${randomUUID()}@example.invalid`,'hash-no-login']);docenteTemporal=temporal.insertId;}
  const [[docente]]=await pool.query('SELECT docente_id,correo FROM DOCENTE ORDER BY docente_id LIMIT 1');
  const [[admin]]=await pool.query('SELECT admin_id FROM ADMINISTRADOR WHERE usuario=?',[ADMIN_USUARIO]);
  const token=firmar({id:docente.docente_id,correo:docente.correo,rol:'docente'});
  await t.test('normaliza máximos diferentes y considera solo el mejor intento por evaluación',()=>{
   const r=(alumno,evaluacion,puntaje,maximo)=>({alumno_id:alumno,evaluacion_id:evaluacion,nombre:'Prueba',apellido:'',puntaje,puntaje_maximo:maximo});
   const notas=resumirCalificaciones([r(1,1,7.5,15),r(1,1,12,15),r(1,2,100,100),r(2,1,15,15),r(3,2,150,100),r(3,3,0,0)]);
   assert.equal(notas.ranking.find(a=>a.alumno_id===1).promedio,90);assert.equal(notas.ranking[0].alumno_id,2);
   assert.equal(notas.promedioGeneral,95);assert.equal(notas.registrosInvalidos,2);assert.equal(notas.lista[0].porcentaje,50);
   assert.equal(resumirCalificaciones([]).promedioGeneral,null);
  });
  await t.test('inicio, ranking y detalle usan la misma escala y fuente',async()=>{
   const panel=await request('/panel',token);assert.equal(panel.status,200);
   const resumen=await request('/dashboard-resumen',token);assert.equal(resumen.status,200);
   const top=await request('/calificaciones/top5',token);assert.deepEqual(top.data,panel.data.top5);
   const lista=await request('/calificaciones',token);assert.deepEqual(lista.data,panel.data.calificaciones);
   assert.equal(resumen.data.promedioGeneral,panel.data.resumen.promedioGeneral);
   const recalculado=resumirCalificaciones(lista.data);assert.equal(recalculado.promedioGeneral,resumen.data.promedioGeneral);
   for(const [campo,tabla] of [['totalAlumnos','ALUMNO'],['totalModulos','MODULO'],['totalCertificados','CERTIFICADO']]){const [[r]]=await pool.query(tabla==='ALUMNO'?'SELECT COUNT(DISTINCT ga.alumno_id) AS total FROM grupo_alumnos ga JOIN grupos_aprendizaje g ON g.grupo_id=ga.grupo_id WHERE g.docente_id=?':tabla==='CERTIFICADO'?'SELECT COUNT(DISTINCT c.certificado_id) AS total FROM CERTIFICADO c JOIN grupo_alumnos ga ON ga.alumno_id=c.alumno_id JOIN grupos_aprendizaje g ON g.grupo_id=ga.grupo_id WHERE g.docente_id=?':'SELECT COUNT(*) AS total FROM MODULO',tabla==='MODULO'?[]:[docente.docente_id]);assert.equal(panel.data.resumen[campo],r.total);}
   assert.ok(lista.data.every(r=>r.evaluacion&&r.titulo_modulo&&r.puntaje_maximo!==undefined));
  });
  await t.test('el avance no desaparece cuando no existen calificaciones',async()=>{
   const db=await pool.getConnection();
   try{
    await db.query('CREATE TEMPORARY TABLE RESULTADO (resultado_id INT, evaluacion_id INT, alumno_id INT, puntaje DECIMAL(10,2), fecha DATETIME)');
    await db.query('START TRANSACTION READ ONLY');
    const panel=await cargarPanelDocente(db);
    assert.equal(panel.resumen.promedioGeneral,null);assert.equal(panel.calificaciones.length,0);
    const [[r]]=await db.query('SELECT COUNT(*) AS total FROM ALUMNO');assert.equal(panel.alumnos.length,r.total);assert.equal(panel.resumen.progresoAlumnos.length,r.total);
   }finally{await db.rollback();await db.query('DROP TEMPORARY TABLE IF EXISTS RESULTADO');db.release();}
  });
  await t.test('protege las consultas y limita el perfil a su propietario',async()=>{
   const alumno=firmar({id:1,correo:'prueba@example.invalid',rol:'alumno'});
   for(const ruta of ['/panel','/usuarios','/calificaciones','/certificados']){assert.equal((await request(ruta)).status,401);assert.equal((await request(ruta,alumno)).status,403);}
   const datos=await request('/datos',token,{docente_id:999999,correo:'otro@example.invalid'},'POST');assert.equal(datos.status,200);assert.equal(datos.data.docente.docente_id,docente.docente_id);
   const adminToken=firmar({id:admin.admin_id,correo:ADMIN_USUARIO,rol:'admin',adminVersion:ADMIN_VERSION});
   assert.equal((await request('/panel',adminToken)).status,200);assert.equal((await request('/datos',adminToken,{},'POST')).status,403);
   assert.equal((await request('/password',token,{password_actual:randomUUID(),nueva_contrasena:'NoSeGuarda123'},'PUT')).status,401);
  });
  await t.test('la contraseña actual es obligatoria y los cambios se aplican solo a la cuenta indicada',async()=>{
   const db=await pool.getConnection();
   try{
    await db.beginTransaction();const hash=await bcrypt.hash('Actual123',4);
    const [r]=await db.query('INSERT INTO DOCENTE(nombre,apellido,correo,contraseña) VALUES(?,?,?,?)',['Prueba','Temporal',`${randomUUID()}@example.invalid`,hash]);
    assert.equal((await cambiarClaveDocente(db,r.insertId,undefined,'Nueva123')).status,400);
    assert.equal((await cambiarClaveDocente(db,r.insertId,'Actual123','á'.repeat(37))).status,400);
    assert.equal((await cambiarClaveDocente(db,r.insertId,'Incorrecta','Nueva123')).status,401);
    const [[antes]]=await db.query('SELECT contraseña FROM DOCENTE WHERE docente_id=?',[r.insertId]);assert.equal(antes.contraseña,hash);
    assert.equal((await cambiarClaveDocente(db,r.insertId,'Actual123','Nueva123')).status,200);
    const [[despues]]=await db.query('SELECT contraseña FROM DOCENTE WHERE docente_id=?',[r.insertId]);assert.ok(await bcrypt.compare('Nueva123',despues.contraseña));
   }finally{await db.rollback();db.release();}
  });
  await t.test('el cambio de contraseña revoca las sesiones anteriores y permite iniciar con la nueva',async()=>{
    const correo = `rotacion-${randomUUID()}@example.invalid`;
    const contraseña = 'TemporalDocente123!';
    const nueva = 'RenovadaDocente123!';
    const [docentePrueba] = await pool.query(
      'INSERT INTO DOCENTE(nombre,apellido,correo,contraseña) VALUES (?,?,?,?)',
      ['Prueba','Rotación',correo,await bcrypt.hash(contraseña,4)]
    );
    try {
      const acceder = clave => request('/login',null,{correo,contraseña:clave},'POST','auth');
      const anterior = await acceder(contraseña);
      assert.equal(anterior.status,200);
      assert.equal((await request('/password',anterior.data.token,{password_actual:contraseña,nueva_contrasena:nueva},'PUT')).status,200);
      assert.equal((await request('/panel',anterior.data.token)).status,401);
      assert.equal((await acceder(contraseña)).status,401);
      const vigente = await acceder(nueva);
      assert.equal(vigente.status,200);
      assert.equal((await request('/panel',vigente.data.token)).status,200);
    } finally {
      await pool.query("DELETE FROM sesiones_version WHERE rol = 'docente' AND cuenta_id = ?",[docentePrueba.insertId]);
      await pool.query('DELETE FROM DOCENTE WHERE docente_id = ?',[docentePrueba.insertId]);
    }
  });
  await t.test('distingue archivos PDF existentes de referencias rotas sin exponer rutas internas',async()=>{
   const dir=await mkdtemp(path.join(tmpdir(),'agora-cert-test-'));
   try{
    await writeFile(path.join(dir,'prueba.pdf'),'%PDF-1.4\n');
    assert.equal((await consultarArchivoCertificado('C:\\anterior\\prueba.pdf',dir)).archivo_disponible,true);
    assert.equal((await consultarArchivoCertificado('no-existe.pdf',dir)).ruta_archivo,null);
    assert.equal((await consultarArchivoCertificado('archivo.html',dir)).ruta_archivo,null);
   }finally{assert.equal(path.dirname(path.resolve(dir)),path.resolve(tmpdir()));assert.ok(path.basename(dir).startsWith('agora-cert-test-'));await rm(dir,{recursive:true,force:true});}
   const certificados=await request('/certificados',token);assert.equal(certificados.status,200);
   assert.ok(certificados.data.every(c=>typeof c.archivo_disponible==='boolean'&&!('ruta_certificado' in c)));
  });
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));if(docenteTemporal)await pool.query('DELETE FROM DOCENTE WHERE docente_id=?',[docenteTemporal]);await pool.end();}
});
