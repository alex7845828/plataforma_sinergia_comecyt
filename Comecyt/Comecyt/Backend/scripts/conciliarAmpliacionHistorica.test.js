import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluarConciliacion } from './conciliarAmpliacionHistorica.js';
import { construirInforme } from '../services/informeAdmin.js';

const fechaEvaluacion = '2026-11-13T05:13:25.000Z';
const base = () => ({
  alumno: { alumno_id: 49 },
  modulo: { total_contenidos: 6 },
  lecciones: [
    'Primeros pasos con ChatGPT y Gemini', 'Cómo escribir instrucciones útiles',
    'Verificación de respuestas y privacidad', 'Resúmenes y borradores verificables',
    'Proyecto práctico con ChatGPT y Gemini', 'Evaluación final · ChatGPT y Gemini'
  ].map((titulo, indice) => ({ numero: indice + 1, titulo, tipo: indice === 5 ? 'evaluacion' : 'contenido' })),
  completados: [1, 2, 3, 4].map(contenido_id => ({ contenido_id, alumno_id: 49, fecha_completado: contenido_id === 4 ? fechaEvaluacion : '2026-11-13T05:12:41.000Z' })),
  progreso: [{ progreso_actual: 4, alumno_id: 49 }],
  certificado: { certificado_id: 5, ruta_certificado: 'Constancia_AGORA_M11_v2_3810e00d-4816-4b94-b376-854acaecd677.pdf', fecha_emision: '2026-11-13T05:13:51.000Z' },
  resultados: [{ resultado_id: 26, evaluacion_id: 9, modulo_id: 11, puntaje: 100, maximo: 100, fecha: fechaEvaluacion }],
  respaldo: null
});

test('el informe conserva los pendientes y explica la versión acreditada', () => {
  const informe = construirInforme({
    alumnos: [{ alumno_id: 49, nombre: 'Prueba', apellido: '', correo: 'prueba@example.invalid' }],
    docentes: [], modulos: [{ modulo_id: 11, titulo: 'ChatGPT y Gemini', total_contenidos: 6 }],
    contenidos: [],
    completados: [1, 2, 3].map(contenido_id => ({ correo: 'prueba@example.invalid', modulo_id: 11, contenido_id })),
    guardados: [{ correo: 'prueba@example.invalid', modulo_id: 11, progreso_actual: 3 }],
    certificados: [{ alumno_id: 49, modulo_id: 11, fecha_emision: fechaEvaluacion }],
    conciliacionesHistoricas: [{ alumno_id: 49, modulo_id: 11, total_contenidos: 4 }]
  });
  const [detalle] = informe.detalles.get(49);
  assert.equal(detalle.constancia_version_anterior, true);
  assert.equal(detalle.progreso_actual, 3);
  assert.deepEqual(detalle.lecciones_pendientes, [4, 5, 6]);
  assert.match(detalle.motivo_revision, /versión de 4 contenidos/);
  assert.match(detalle.motivo_revision, /3\/6/);
});

test('la conciliación solo admite la evaluación anterior a la ampliación del módulo', () => {
  assert.equal(evaluarConciliacion(base()).aplicable, true);
  const casos = [
    estado => { estado.completados[3].fecha_completado = '2026-11-21T05:13:25.000Z'; },
    estado => { estado.completados.push({ contenido_id: 5, alumno_id: 49 }); },
    estado => { estado.progreso[0].progreso_actual = 5; },
    estado => { estado.resultados[0].puntaje = 50; },
    estado => { estado.certificado.fecha_emision = '2026-11-21T05:13:51.000Z'; },
    estado => { estado.respaldo = { clave: 'ya-aplicada' }; },
    estado => { estado.lecciones[3].titulo = 'Otro contenido'; }
  ];
  for (const cambiar of casos) {
    const estado = base();
    cambiar(estado);
    assert.equal(evaluarConciliacion(estado).aplicable, false);
  }
});
