import {parse} from '@babel/parser';
import {recorrido} from '../src/curso/juegosRepaso.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=new URL('../',import.meta.url);
const catalogo=JSON.parse(await readFile(new URL('src/curso/catalogo.json',root),'utf8'));
const material=JSON.parse(await readFile(new URL('src/curso/materialTutor.json',root),'utf8'));
const {outputFiles}=await build({stdin:{contents:`export {leccionesCobrosDigitales} from './src/curso/cobrosDigitales.js';export {leccionesSeguridadDigital} from './src/curso/seguridadDigital.js';export {leccionesNuevas} from './src/curso/leccionesNuevas.js';export {practicasGuiadas} from './src/curso/practicasGuiadas.js';export {cobrosRecursos} from './src/curso/cobrosRecursos.js';export {seguridadRecursos} from './src/curso/seguridadRecursos.js';export {nuevosRecursos} from './src/curso/nuevosRecursos.js';`,resolveDir:fileURLToPath(root)},bundle:true,write:false,format:'esm',platform:'node'});
const datos=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const guiadas={6:datos.leccionesCobrosDigitales,7:datos.leccionesSeguridadDigital,...datos.leccionesNuevas};
const recursos={6:datos.cobrosRecursos,7:datos.seguridadRecursos,...datos.nuevosRecursos};

test('todo el catálogo tiene una pantalla existente y contexto del tutor sólo para lecciones',async()=>{
 const esperadas=[];
 for(const m of catalogo)for(const [i,l] of m.lecciones.entries()){
  await access(new URL('src/pages/contenido/'+l.archivo,root));
  const id=`${m.id}:${i+1}`;
  if(l.evaluacion){assert.equal(material[id],undefined,`No exponer el examen ${id} al tutor`);continue;}
  esperadas.push(id);const contexto=material[id];assert.ok(contexto,`Sin material ${id}`);
  assert.equal(contexto.modulo_id,m.id);assert.equal(contexto.numero,i+1);assert.equal(contexto.titulo,l.nombre);
  assert.ok(contexto.bloques.some(b=>b.parrafos.length));assert.ok(contexto.fuentes.some(f=>f.url===`/modulo/${m.id}/contenido/${i+1}`));
 }
 assert.deepEqual(Object.keys(material).sort(),esperadas.sort());
});

test('las lecciones guiadas tienen prácticas y actividades con respuestas válidas',()=>{
 for(const [id,lecciones] of Object.entries(guiadas)){
  const modulo=catalogo.find(m=>m.id===Number(id));
  assert.equal(lecciones.length,modulo.lecciones.filter(l=>!l.evaluacion).length);
  lecciones.forEach((l,i)=>{
   assert.ok(l.titulo&&l.intro&&l.bloques.length,`Contenido incompleto ${id}/${i+1}`);
   assert.ok(l.bloques.every(b=>b.length>1&&b.every(t=>typeof t==='string'&&t.trim())));
   assert.ok(l.caso.opciones.length>1&&Number.isInteger(l.caso.correcta)&&l.caso.opciones[l.caso.correcta]&&l.caso.explicacion);
   assert.ok(datos.practicasGuiadas[id][i].pasos.length&&datos.practicasGuiadas[id][i].actividad);
  });
 }
});

test('imágenes locales y datos de los apoyos de las lecciones guiadas existen',async()=>{
 for(const [id,apoyos] of Object.entries(recursos))for(const a of apoyos){
  assert.ok(a.objetivos.length&&a.ejemplo.length>1);
  assert.match(a.video.id,/^[A-Za-z0-9_-]{11}$/);
  assert.match(a.fuente[1],/^https:\/\//);
  const carpeta=a.imagen.carpeta||(Number(id)===7?'seguridad':'cobros');
  await access(new URL(`public/images/${carpeta}/${a.imagen.archivo}.jpg`,root));
 }
});


// Se inspecciona el tablero que realmente renderiza cada reto, no una copia de prueba.
test('las once sopas de los retos contienen todas las palabras en casillas rectas y existentes',async()=>{
 function literal(n){
  if(n.type==='StringLiteral'||n.type==='NumericLiteral')return n.value;
  if(n.type==='ArrayExpression')return n.elements.map(literal);
  if(n.type==='ObjectExpression')return Object.fromEntries(n.properties.map(p=>[p.key.name??p.key.value,literal(p.value)]));
  throw new Error('El tablero debe estar formado por datos literales.');
 }
 for(let numero=5;numero<=15;numero++){
  const codigo=await readFile(new URL(`src/pages/contenido/modulo_5_contenido_${numero}.jsx`,root),'utf8');
  const valores={};
  function visitar(n){
   if(!n||typeof n!=='object')return;
   if(n.type==='VariableDeclarator'&&['words','grid','wordPositions'].includes(n.id?.name))valores[n.id.name]=literal(n.init);
   for(const [k,v]of Object.entries(n))if(!['loc','extra'].includes(k)){if(Array.isArray(v))v.forEach(visitar);else if(v&&typeof v==='object')visitar(v);}
  }
  visitar(parse(codigo,{sourceType:'module',plugins:['jsx']}));
  const {words,grid,wordPositions}=valores;
  assert.equal(grid.length,10,`Alto del reto ${numero}`);
  assert.ok(grid.every(f=>f.length===10&&f.every(l=>/^[A-Z]$/.test(l))),`Casillas del reto ${numero}`);
  assert.equal(words.length,8);assert.equal(new Set(words).size,8);
  for(const palabra of words){
   const posiciones=wordPositions[palabra];
   assert.equal(posiciones.map(([f,c])=>grid[f]?.[c]??'?').join(''),palabra,`Reto ${numero}: ${palabra}`);
   const indices=posiciones.map(([f,c])=>f*10+c);
   assert.deepEqual(indices,recorrido(indices[0],indices.at(-1),10),`Trayectoria del reto ${numero}: ${palabra}`);
  }
 }
});
