import PDFDocument from "pdfkit";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const logoTecnm = fileURLToPath(new URL("../assets/logo-tecnm-transparente.png", import.meta.url));
const logoTessfp = fileURLToPath(new URL("../assets/logo-tessfp-transparente.png", import.meta.url));
export const VERSION_CONSTANCIA = "v6";

const escaneoLocal = fileURLToPath(new URL("../.env.firma.jpg", import.meta.url));
const firmantePredeterminado = "Dr. Jesús Alberto García Rojas";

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
  const firmaCodificada = process.env.AGORA_FIRMA_IMAGEN_BASE64?.trim();
  const firmaPngAnterior = process.env.AGORA_FIRMA_PNG_BASE64?.trim();
  const firma = firmaCodificada
    ? Buffer.from(firmaCodificada, "base64")
    : process.env.AGORA_FIRMA_PNG?.trim() || (firmaPngAnterior ? Buffer.from(firmaPngAnterior, "base64") : null);
  const firmante = process.env.AGORA_FIRMA_NOMBRE?.trim() || firmantePredeterminado;
  doc.moveTo(80, 462).lineTo(width - 80, 462).strokeColor("#B8CDBE").stroke();
  doc.font("Helvetica-Bold").fontSize(10).fillColor(verde).text("FECHA DE EMISIÓN", 80, 493);
  if (firma) {
    doc.image(firma, width / 2 - 78, 465, { fit: [156, 50], align: "center", valign: "center" });
  } else if (existsSync(escaneoLocal)) {
    // Encuadre del trazo en la foto original (1000 × 1270 px).
    const recorte = { x: 382, y: 720, ancho: 470, alto: 220 };
    const escala = 46 / recorte.alto;
    const x = (width - recorte.ancho * escala) / 2;
    const y = 467;
    doc.save();
    doc.rect(x, y, recorte.ancho * escala, 46).clip();
    doc.image(escaneoLocal, x - recorte.x * escala, y - recorte.y * escala, { width: 1000 * escala });
    doc.restore();
  } else {
    doc.font("Helvetica").fontSize(9).fillColor(tinta)
      .text("Firma institucional pendiente", width / 2 - 115, 496, { width: 230, align: "center" });
  }
  doc.moveTo(width / 2 - 99, 518).lineTo(width / 2 + 99, 518).strokeColor("#B8CDBE").stroke();
  doc.font("Helvetica-Bold").fontSize(11).fillColor(verde)
    .text(firmante, width / 2 - 135, 526, { width: 270, height: 20, ellipsis: true, align: "center" });
  doc.font("Helvetica").fontSize(9).fillColor(tinta)
    .text("Responsable académico de ÁGORA", width / 2 - 135, 544, { width: 270, align: "center" });
  if (qr) {
    doc.image(qr, width - 124, 467, { width: 73, height: 73 });
    doc.link(width - 124, 467, 73, 73, url);
    doc.fontSize(8).text('Verificar constancia', width - 151, 544, { width: 128, align: 'center', link: url });
  }
  doc.font("Helvetica").fontSize(12).fillColor(tinta).text(fechaTexto, 80, 510);
  doc.fontSize(7).text(folio, 80, 543, { width: 244, link: url });
  return doc;
}
