export const normalizarPalabra = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
export function azarSemilla(semilla) {
  let estado = semilla >>> 0;
  return () => { estado = (Math.imul(1664525, estado) + 1013904223) >>> 0; return estado / 4294967296; };
}
export function mezclar(elementos, azar = Math.random) {
  const copia = [...elementos];
  for (let i = copia.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [copia[i], copia[j]] = [copia[j], copia[i]]; }
  return copia;
}
export function recorrido(inicio, fin, lado) {
  if (![inicio, fin, lado].every(Number.isInteger) || lado < 1 || inicio < 0 || fin < 0 || inicio >= lado * lado || fin >= lado * lado) return [];
  const [y, x] = [Math.floor(inicio / lado), inicio % lado];
  const [dy, dx] = [Math.floor(fin / lado) - y, fin % lado - x];
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return [];
  const pasos = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: pasos + 1 }, (_, i) => (y + Math.sign(dy) * i) * lado + x + Math.sign(dx) * i);
}
export function crearSopa(palabras, semilla = Date.now(), lado = 10) {
  const lista = palabras.map(normalizarPalabra);
  if (lista.some(p => !p || p.length > lado) || new Set(lista).size !== lista.length) throw new Error('Palabras incompatibles con el tablero');
  const azar = azarSemilla(semilla);
  const letras = Array(lado * lado).fill('');
  const posiciones = {};
  const direcciones = [[0,1],[1,0],[1,1],[0,-1],[-1,0],[-1,-1],[1,-1],[-1,1]];
  for (const palabra of [...lista].sort((a,b) => b.length-a.length)) {
    let puesta = false;
    for (const celda of mezclar(Array.from({length:lado*lado},(_,i)=>i),azar)) {
      for (const [dy,dx] of mezclar(direcciones,azar)) {
        const y=Math.floor(celda/lado),x=celda%lado;
        const fy=y+dy*(palabra.length-1),fx=x+dx*(palabra.length-1);
        if(fy<0||fy>=lado||fx<0||fx>=lado) continue;
        const indices=Array.from({length:palabra.length},(_,i)=>(y+dy*i)*lado+x+dx*i);
        if(indices.some((n,i)=>letras[n]&&letras[n]!==palabra[i])) continue;
        indices.forEach((n,i)=>{letras[n]=palabra[i];});posiciones[palabra]=indices;puesta=true;break;
      }
      if(puesta)break;
    }
    if(!puesta)throw new Error('No fue posible colocar todas las palabras');
  }
  for(let i=0;i<letras.length;i++)if(!letras[i])letras[i]='ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(azar()*26)];
  return {letras,posiciones,lado};
}
export function preguntasRepaso(material) {
  const conceptos=material.conceptos;
  return [...conceptos.slice(0,3).map((c,i)=>({pregunta:`¿Qué concepto corresponde a esta explicación? ${c.definicion}`,opciones:conceptos.map(t=>t.palabra),correcta:i,explicacion:`${c.palabra}: ${c.definicion}`})),material.caso];
}
