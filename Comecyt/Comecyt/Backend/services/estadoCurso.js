export function describirEstadoCurso(lecciones, total, aprobado, emitida) {
  const pendientes = Array.from({ length: total }, (_, i) => i + 1).filter(n => !lecciones.has(n));
  const huecos = pendientes.filter(n => [...lecciones].some(completa => completa > n));
  const completo = total > 0 && pendientes.length === 0;
  const revision = huecos.length > 0 || (emitida && (!completo || !aprobado));
  return { contenidos_terminados: completo, evaluacion_aprobada: aprobado, constancia_emitida: emitida,
    requiere_revision: revision, lecciones_pendientes: pendientes,
    motivo_revision: revision ? 'El historial contiene lecciones pendientes o una constancia que requiere conciliación. Se conservan los registros.' : null,
    estado: revision ? 'requiere-revision' : completo && aprobado ? 'acreditado' : completo ? 'evaluacion-pendiente' : lecciones.size ? 'en-progreso' : 'sin-iniciar' };
}
