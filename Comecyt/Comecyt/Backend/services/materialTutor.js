import {readFileSync} from 'node:fs';
const materiales=JSON.parse(readFileSync(new URL('../../RedesSociales/Comecyt/RedesSociales/src/curso/materialTutor.json',import.meta.url),'utf8'));
export const materialLeccion=(modulo,numero)=>materiales[`${Number(modulo)}:${Number(numero)}`]||null;
export function contextoTutor(material) {
 return JSON.stringify({curso:material.modulo,leccion:material.titulo,objetivos:material.objetivos,bloques:material.bloques,practica:material.practica,fuentes:material.fuentes}).slice(0,16000);
}
