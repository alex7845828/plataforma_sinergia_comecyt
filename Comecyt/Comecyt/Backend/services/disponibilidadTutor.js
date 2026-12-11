// Pausa compartida por instancia: evita insistir cuando el proveedor no puede responder.
export function crearDisponibilidadTutor({ ahora = Date.now } = {}) {
  let fallos = 0;
  let hasta = 0;
  let codigo = null;
  return {
    estado() {
      const reintentar_en = Math.max(0, Math.ceil((hasta - ahora()) / 1000));
      return { reintentar_en, codigo: reintentar_en ? codigo : null };
    },
    exito() { if (hasta <= ahora()) { fallos = 0; hasta = 0; codigo = null; } },
    fallo(error) {
      if (error.codigo === 'CONSULTA_CANCELADA') return;
      fallos++;
      const espera = error.codigo === 'CUOTA_PROVEEDOR' ? (error.reintentarEn || 60)
        : error.codigo === 'CONFIGURACION_PROVEEDOR' ? 120 : fallos >= 3 ? 30 : 0;
      if (espera) { hasta = Math.max(hasta, ahora() + espera * 1000); codigo = error.codigo; }
    }
  };
}
