export const PREFIJO_AVATAR = "agora.avatar.";
export function limpiarSesion() {
 for(const clave of ['token','user','role','rol','correo'])localStorage.removeItem(clave);
 sessionStorage.removeItem('agora-vista-previa');
}
