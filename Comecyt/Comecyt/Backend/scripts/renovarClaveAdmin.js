import bcrypt from 'bcryptjs';
import {readFile,writeFile} from 'node:fs/promises';
import {emitKeypressEvents} from 'node:readline';
import {ADMIN_PASSWORD_HASH} from '../config/administrador.js';
async function clave(mensaje){
 if(!process.stdin.isTTY)throw Error('Ejecuta este comando en una terminal interactiva.');
 process.stdout.write(mensaje);emitKeypressEvents(process.stdin);process.stdin.setRawMode(true);process.stdin.resume();
 return new Promise((resolve,reject)=>{let texto='';function terminar(error){process.stdin.removeListener('keypress',pulsar);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n');error?reject(error):resolve(texto);}
 function pulsar(str,key){if(key?.ctrl&&key.name==='c')return terminar(Error('Cancelado'));if(key?.name==='return')return terminar();if(key?.name==='backspace'){texto=texto.slice(0,-1);return;}if(str&&!key?.ctrl)texto+=str;}
 process.stdin.on('keypress',pulsar);
 });
}
try{
 if(!await bcrypt.compare(await clave('Contraseña administrativa actual (oculta): '),ADMIN_PASSWORD_HASH))throw Error('La contraseña actual no es correcta.');
 const nueva=await clave('Nueva contraseña (mínimo 12 caracteres, oculta): ');
 if(nueva.length<12||Buffer.byteLength(nueva)>72)throw Error('Usa al menos 12 caracteres y hasta 72 bytes.');
 if(nueva!==await clave('Confirma la nueva contraseña: '))throw Error('Las contraseñas no coinciden.');
 const hash=await bcrypt.hash(nueva,12);const archivo=new URL('../.env',import.meta.url);const anterior=await readFile(archivo,'utf8');
 const limpio=anterior.replace(/^ADMIN_PASSWORD_HASH=.*\r?\n?/gm,'');await writeFile(archivo,limpio.trimEnd()+`\nADMIN_PASSWORD_HASH=${hash}\n`);
 console.log('Clave renovada en la configuración privada. Reinicia la API para aplicarla e invalidar las sesiones administrativas anteriores.');
}catch(e){console.error(e.message);process.exitCode=1;}
