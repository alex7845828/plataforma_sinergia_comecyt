import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { parse } from '@babel/parser';
const root=new URL('../',import.meta.url);
const catalogo=JSON.parse(await readFile(new URL('src/curso/catalogo.json',root),'utf8'));
const bundle=await build({stdin:{contents:`export {materialPorModulo} from './src/curso/apoyosAprendizaje.js'; export {practicasGuiadas} from './src/curso/practicasGuiadas.js';`,resolveDir:fileURLToPath(root)},bundle:true,write:false,format:'esm',platform:'node'});
const {materialPorModulo,practicasGuiadas}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const limpiar=s=>s.replace(/\s+/g,' ').trim();
function texto(n){if(n.type==='JSXText')return n.value;if(n.type==='JSXExpressionContainer'&&n.expression.type==='StringLiteral')return n.expression.value;return (n.children||[]).map(texto).join(' ');}
function extraer(n,out){if(!n||typeof n!=='object')return;if(n.type==='JSXElement'&&['p','li','h2','h3','h4'].includes(n.openingElement.name.name)){const t=limpiar(texto(n));if(t.length>25&&!/Guardando|contenido completado|Habilitando/.test(t))out.push(t);return;}for(const [key,v]of Object.entries(n))if(!['loc','start','end','extra','comments'].includes(key)){if(Array.isArray(v))v.forEach(x=>extraer(x,out));else extraer(v,out);}}
const material={};
for(const m of catalogo)for(const [i,l]of m.lecciones.entries()){
 if(l.evaluacion)continue;
 const educativo=materialPorModulo[m.id]?.[i];const bloques=[];
 if(educativo){for(const [titulo,...parrafos]of educativo.bloques)bloques.push({titulo,parrafos});}
 else{const fuente=await readFile(new URL('src/pages/contenido/'+l.archivo,root),'utf8');const partes=[];extraer(parse(fuente,{sourceType:'module',plugins:['jsx']}),partes);bloques.push({titulo:l.nombre,parrafos:[...new Set(partes)]});}
 const practica=practicasGuiadas[m.id]?.[i];
 const objetivos=educativo?[educativo.intro]:[`Explicar con tus palabras lo aprendido sobre ${l.nombre.toLowerCase()}.`,`Aplicar una recomendación de la lección en un ejemplo ficticio.`];
 const fuentes=[{titulo:l.nombre,url:`/modulo/${m.id}/contenido/${i+1}`,tipo:'Material de ÁGORA'},...(educativo?.recursos||[]).filter(([,url])=>/^https:\/\//.test(url)).map(([titulo,url])=>({titulo,url,tipo:'Recurso de consulta'}))];
 const parrafos=bloques.flatMap(b=>b.parrafos);if(!parrafos.length)throw Error('Sin material '+m.id+'/'+(i+1));
 material[`${m.id}:${i+1}`]={modulo_id:m.id,numero:i+1,titulo:l.nombre,modulo:m.titulo,objetivos,bloques,resumen:parrafos.slice(0,3),practica:practica?{titulo:practica.titulo,pasos:practica.pasos,actividad:practica.actividad}:null,fuentes,lectura_minutos:Math.max(2,Math.ceil(parrafos.join(' ').split(/\s+/).length/150)),revision:createHash('sha256').update(JSON.stringify({bloques,objetivos})).digest('hex').slice(0,12)};
}
const destino=new URL('src/curso/materialTutor.json',root);
const generado=JSON.stringify(material,null,2)+'\n';
if(process.argv.includes('--check')){
 const actual=JSON.parse(await readFile(destino,'utf8'));
 if(JSON.stringify(actual)!==JSON.stringify(material))throw new Error('El material del tutor no coincide con las lecciones. Ejecuta npm run tutor:material y revisa los cambios.');
 console.log(Object.keys(material).length+' lecciones sincronizadas con el tutor; evaluaciones excluidas.');
}else{
 await writeFile(destino,generado);
 console.log(Object.keys(material).length+' lecciones educativas exportadas; sin código ni exámenes.');
}
