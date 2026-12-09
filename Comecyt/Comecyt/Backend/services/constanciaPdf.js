import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";

const logoTecnm = fileURLToPath(new URL("../assets/logo-tecnm-transparente.png", import.meta.url));
const logoTessfp = fileURLToPath(new URL("../assets/logo-tessfp-transparente.png", import.meta.url));
export const VERSION_CONSTANCIA = "v3";

const verde = "#143D32";
const verdeClaro = "#D8EDB4";
const tinta = "#253B32";

export function crearConstancia({ alumno, modulo, fecha, folio, qr, url }) {
  const doc = new PDFDocument({
    size: "A4", layout: "landscape", margin: 0,
    info: { Title: `Constancia · ${modulo.titulo}`, Author: "ÁGORA COMECYT" }
  });
  const { width, height } = doc.page;
  const nombre = [alumno.nombre, alumno.apellido].filter(Boolean).join(" ").trim();
  const centrado = { width: width - 150, align: "center" };
  function textoAjustado(texto, y, tamano, alto) {
    doc.font("Helvetica-Bold").fontSize(tamano);
    while (doc.heightOfString(texto, centrado) > alto && tamano > 9) doc.fontSize(--tamano);
    doc.text(texto, 75, y, { ...centrado, height: alto, ellipsis: true });
  }

  doc.rect(0, 0, width, height).fill(verde);
  doc.polygon([0, height], [0, height - 112], [205, height]).fill("#21654E");
  doc.polygon([width, 0], [width - 190, 0], [width, 104]).fill("#21654E");
  doc.rect(26, 26, width - 52, height - 52).fill("#FAFCF8");
  doc.rect(35, 35, width - 70, height - 70).lineWidth(1).stroke("#B8CDBE");
  doc.image(logoTecnm, 55, 51, { fit: [112, 76], align: "left", valign: "center" });
  doc.image(logoTessfp, width - 167, 51, { fit: [112, 76], align: "right", valign: "center" });

  doc.font("Helvetica-Bold").fontSize(20).fillColor(verde)
    .text("ÁGORA · COMECYT", 75, 67, centrado);
  doc.font("Helvetica").fontSize(11).fillColor(tinta)
    .text("Tecnológico de Estudios Superiores de San Felipe del Progreso", 75, 98, centrado);
  doc.moveTo(80, 137).lineTo(width - 80, 137).strokeColor("#B8CDBE").stroke();

  doc.font("Helvetica-Bold").fontSize(42).fillColor(verde)
    .text("Constancia de acreditación", 75, 168, centrado);
  doc.font("Helvetica").fontSize(14).fillColor(tinta)
    .text("Se otorga a", 75, 232, centrado);

  doc.fillColor(verde);
  textoAjustado(nombre, 260, 33, 70);
  doc.roundedRect(width / 2 - 52, 337, 104, 4, 2).fill(verdeClaro);
  doc.font("Helvetica").fontSize(15).fillColor(tinta)
    .text("Por haber concluido satisfactoriamente el módulo", 75, 357, centrado);
  doc.fillColor(verde);
  textoAjustado(modulo.titulo, 388, 27, 64);

  const fechaTexto = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long", timeZone: "America/Mexico_City"
  }).format(fecha);
  doc.moveTo(80, 492).lineTo(width - 160, 492).strokeColor("#B8CDBE").stroke();
  doc.font("Helvetica-Bold").fontSize(10).fillColor(verde).text("FECHA DE EMISIÓN", 80, 507);
  if (process.env.AGORA_FIRMA_PNG && process.env.AGORA_FIRMA_NOMBRE) {
    doc.image(process.env.AGORA_FIRMA_PNG, width / 2 - 64, 496, { fit: [128, 27], align: 'center' });
    doc.fontSize(9).text(process.env.AGORA_FIRMA_NOMBRE, width / 2 - 115, 525, { width: 230, height: 20, ellipsis: true, align: 'center' });
  }
  if (qr) {
    doc.image(qr, width - 124, 456, { width: 73, height: 73 });
    doc.link(width - 124, 456, 73, 73, url);
    doc.fontSize(8).text('Verificar constancia', width - 151, 532, { width: 128, align: 'center', link: url });
  }
  doc.font("Helvetica").fontSize(12).fillColor(tinta).text(fechaTexto, 80, 525);
  doc.fontSize(8).text(folio, 80, 545, { width: width - 160, link: url });
  return doc;
}
