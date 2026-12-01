export function validarRegistro(req, res, next) {
  const datos = req.body || {};
  const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : '';
  const apellido = typeof datos.apellido === 'string' ? datos.apellido.trim() : '';
  const correo = typeof datos.correo === 'string' ? datos.correo.trim().toLowerCase() : '';
  const clave = datos.contraseña;
  if (!nombre || nombre.length > 100 || !apellido || apellido.length > 100 || correo.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ||
      typeof clave !== 'string' || clave.length < 6 || Buffer.byteLength(clave, 'utf8') > 72 ||
      (datos.telefono != null && (typeof datos.telefono !== 'string' || datos.telefono.length > 20))) {
    const mensaje = 'Revisa tus datos: nombre y apellidos hasta 100 caracteres, correo válido, teléfono hasta 20 caracteres y contraseña de al menos 6 caracteres y hasta 72 bytes.';
    return res.status(400).json({ error: mensaje, message: mensaje });
  }
  Object.assign(req.body, { nombre, apellido, correo });
  next();
}
