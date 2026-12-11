import test from 'node:test';import assert from 'node:assert/strict';import {createHmac} from 'node:crypto';
import {origenPermitido,verificarWebhook,cabecerasSeguras} from '../middleware/seguridadHttp.js';
test('CORS permite solo los orígenes configurados en producción', () => {
  const previo = { NODE_ENV: process.env.NODE_ENV, CORS_ORIGINS: process.env.CORS_ORIGINS };
  try {
    process.env.CORS_ORIGINS = 'https://agora-revision-diseno.vercel.app';
    process.env.NODE_ENV = 'development';
    assert.equal(origenPermitido('http://localhost:5173'), true);
    assert.equal(origenPermitido('https://localhost.atacante.test'), false);
    process.env.NODE_ENV = 'production';
    assert.equal(origenPermitido('http://localhost:5173'), false);
    assert.equal(origenPermitido('https://comecyt.vercel.app'), false);
    assert.equal(origenPermitido('https://agora-revision-diseno.vercel.app'), true);
    assert.equal(origenPermitido(undefined), true);
  } finally {
    for (const [clave, valor] of Object.entries(previo)) {
      if (valor === undefined) delete process.env[clave];
      else process.env[clave] = valor;
    }
  }
});
test('webhook exige firma válida sobre el cuerpo original',()=>{const previo=process.env.WHATSAPP_APP_SECRET;try{process.env.WHATSAPP_APP_SECRET='secreto-de-prueba';const rawBody=Buffer.from('{"evento":1}');const firma='sha256='+createHmac('sha256','secreto-de-prueba').update(rawBody).digest('hex');let aprobado=false,estado;const res={status(n){estado=n;return this},json(){},sendStatus(n){estado=n}};verificarWebhook({rawBody,get:()=>firma},res,()=>aprobado=true);assert.equal(aprobado,true);aprobado=false;verificarWebhook({rawBody:Buffer.from('{}'),get:()=>firma},res,()=>aprobado=true);assert.equal(aprobado,false);assert.equal(estado,403);delete process.env.WHATSAPP_APP_SECRET;verificarWebhook({get:()=>firma},res,()=>aprobado=true);assert.equal(estado,503);}finally{if(previo===undefined)delete process.env.WHATSAPP_APP_SECRET;else process.env.WHATSAPP_APP_SECRET=previo;}});
test('API no se almacena en caché y evita interpretación de tipos',()=>{let headers;cabecerasSeguras({path:'/api/gestion'},{set(h,v){headers={...headers,...(typeof h==='string'?{[h]:v}:h)}}},()=>{});assert.equal(headers['Cache-Control'],'no-store');assert.equal(headers['X-Content-Type-Options'],'nosniff');});
