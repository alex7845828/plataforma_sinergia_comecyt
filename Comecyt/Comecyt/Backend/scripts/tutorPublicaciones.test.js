import test from 'node:test';
import assert from 'node:assert/strict';
import {materialLeccion,materialTutorVigente,contextoTutor} from '../services/materialTutor.js';
import {instruccionesTutor} from '../services/tutorInstrucciones.js';

const material=materialLeccion(1,1);
function baseRevisiones(filas) {
 return {async query(sql,parametros) {
  assert.match(sql,/publicada_en IS NOT NULL/);
  assert.match(sql,/ORDER BY publicada_en DESC,revision_id DESC LIMIT 1/);
  assert.deepEqual(parametros,[material.modulo_id,material.numero]);
  const ultima=filas.filter(r=>r.publicada_en!==null)
   .sort((a,b)=>b.publicada_en.localeCompare(a.publicada_en)||b.revision_id-a.revision_id)[0];
  return [ultima?[ultima]:[]];
 }};
}

test('el tutor usa solo la última publicación y cita su revisión',async()=>{
 const filas=[
  {revision_id:1,texto:'Complemento anterior',publicada_en:'2026-01-01 10:00:00'},
  {revision_id:2,texto:'Actualización vigente sobre el correo',publicada_en:'2026-01-02 10:00:00'},
  {revision_id:3,texto:'Borrador que no debe ver el alumno',publicada_en:null}
 ];
 const vigente=await materialTutorVigente(baseRevisiones(filas),material);
 const instrucciones=instruccionesTutor(vigente,'explicar');
 assert.equal(vigente.complemento_publicado.revision_id,2);
 assert.match(instrucciones,/Actualización vigente sobre el correo/);
 assert.doesNotMatch(instrucciones,/Borrador que no debe ver el alumno|Complemento anterior/);
 assert.match(instrucciones,/actualización vigente/);
 assert.ok(vigente.fuentes.some(f=>f.titulo.includes('revisión 2')&&f.url==='/modulo/1/contenido/1'));
 assert.equal(material.complemento_publicado,undefined);
 assert.equal(material.fuentes.length,1);
});

test('una publicación posterior se refleja sin reiniciar el tutor',async()=>{
 const filas=[{revision_id:4,texto:'Versión inicial',publicada_en:'2026-01-03 10:00:00'}];
 const db=baseRevisiones(filas);
 const primera=await materialTutorVigente(db,material);
 filas.push({revision_id:5,texto:'Corrección publicada después',publicada_en:'2026-01-04 10:00:00'});
 const segunda=await materialTutorVigente(db,material);
 assert.equal(primera.complemento_publicado.revision_id,4);
 assert.equal(segunda.complemento_publicado.revision_id,5);
 assert.match(contextoTutor(segunda),/Corrección publicada después/);
 assert.doesNotMatch(contextoTutor(segunda),/Versión inicial/);
});

test('sin publicación conserva el contexto y las fuentes originales',async()=>{
 const vigente=await materialTutorVigente(baseRevisiones([{revision_id:9,texto:'Sólo borrador',publicada_en:null}]),material);
 assert.equal(vigente,material);
 assert.doesNotMatch(contextoTutor(vigente),/Sólo borrador/);
 assert.deepEqual(vigente.fuentes,material.fuentes);
});

test('el complemento publicado se incluye completo aunque la lección sea extensa',async()=>{
 const texto='Contenido publicado '+ 'x'.repeat(11950);
 const vigente=await materialTutorVigente(baseRevisiones([{revision_id:10,texto,publicada_en:'2026-01-05 10:00:00'}]),material);
 assert.ok(contextoTutor(vigente).includes(texto));
 assert.ok(contextoTutor(vigente).length<=16000);
});
