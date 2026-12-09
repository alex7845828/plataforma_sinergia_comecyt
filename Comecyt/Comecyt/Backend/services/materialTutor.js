import {readFileSync} from 'node:fs';
const materiales=JSON.parse(readFileSync(new URL('../../RedesSociales/Comecyt/RedesSociales/src/curso/materialTutor.json',import.meta.url),'utf8'));
export const materialLeccion=(modulo,numero)=>materiales[`${Number(modulo)}:${Number(numero)}`]||null;
export async function materialTutorVigente(db,material) {
 const [[revision]]=await db.query(
  'SELECT revision_id,texto,publicada_en FROM revisiones_leccion WHERE modulo_id=? AND numero=? AND publicada_en IS NOT NULL ORDER BY publicada_en DESC,revision_id DESC LIMIT 1',
  [material.modulo_id,material.numero]
 );
 if(!revision)return material;
 if(typeof revision.texto!=='string'||!revision.texto.trim()||revision.texto.length>12000)throw new Error('El complemento publicado no tiene contenido válido.');
 return {...material,
  complemento_publicado:{revision_id:revision.revision_id,publicada_en:revision.publicada_en,texto:revision.texto},
  fuentes:[...material.fuentes,{titulo:`Complemento publicado de la lección (revisión ${revision.revision_id})`,url:`/modulo/${material.modulo_id}/contenido/${material.numero}`,tipo:'Actualización de ÁGORA'}]
 };
}
export function contextoTutor(material) {
 const base=JSON.stringify({curso:material.modulo,leccion:material.titulo,objetivos:material.objetivos,bloques:material.bloques,practica:material.practica,fuentes:material.fuentes}).slice(0,16000);
 if(!material.complemento_publicado)return base;
 const {revision_id,publicada_en,texto}=material.complemento_publicado;
 const encabezado=`\nComplemento publicado de la lección (revisión ${revision_id}, ${publicada_en}):\n`;
 const disponible=Math.max(0,16000-encabezado.length-texto.length);
 const resumen=JSON.stringify({curso:material.modulo,leccion:material.titulo,objetivos:material.objetivos,resumen:material.resumen,practica:material.practica,fuentes:material.fuentes,bloques:material.bloques});
 return `${resumen.slice(0,disponible)}${encabezado}${texto}`;
}
