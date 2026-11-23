import "../../Css/PanelAlumno.css";
import { Award, BookOpenCheck, CircleAlert } from "lucide-react";
export default function EstadoCurso({ modulo }) {
  if (!modulo.requiere_revision && !modulo.constancia_emitida && !(modulo.evaluacion_aprobada && modulo.temas?.some(t => t.evaluacion))) return null;
  return <div className="estado-curso">
    <div className="estado-curso__etiquetas">
      {modulo.evaluacion_aprobada && modulo.temas?.some(t => t.evaluacion) && <span><BookOpenCheck size={14} aria-hidden="true" /> Evaluación aprobada</span>}
      {modulo.constancia_emitida && <span><Award size={14} aria-hidden="true" /> Constancia emitida</span>}
    </div>
    {modulo.requiere_revision && <p className="estado-curso__revision"><CircleAlert size={15} aria-hidden="true" /> Historial por revisar. Contenidos pendientes: {modulo.lecciones_pendientes.join(", ") || "ninguno"}. Consulta a tu docente antes de solicitar una nueva constancia.</p>}
  </div>;
}
