export const buscarTexto = valor => String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function fechaDocente(valor, hora = false) {
  if (!valor || Number.isNaN(new Date(valor).getTime())) return "—";
  const opciones = { timeZone: "America/Mexico_City" };
  return hora ? new Date(valor).toLocaleString("es-MX", opciones) : new Date(valor).toLocaleDateString("es-MX", opciones);
}
