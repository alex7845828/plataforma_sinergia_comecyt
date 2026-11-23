import { Link } from "react-router-dom";
import { Accessibility, ArrowRight, BookOpen, Compass, GraduationCap, Lightbulb, Rocket, ShieldCheck, Target } from "lucide-react";
import { MODULOS, TOTAL_CONTENIDOS } from "../curso/catalogo";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";
import "../Css/ExperienciaAlumno.css";
import "../Css/Presentacion.css";

const valores = [
  { titulo: "Accesibilidad", Icono: Accessibility, texto: "Contenidos claros y comprensibles para usuarios con distintos niveles de conocimiento tecnológico." },
  { titulo: "Responsabilidad digital", Icono: Compass, texto: "Promovemos el uso ético, seguro y consciente de las plataformas de comunicación." },
  { titulo: "Aprendizaje práctico", Icono: BookOpen, texto: "Enseñanza basada en ejemplos reales, simulaciones y pasos claros." },
  { titulo: "Innovación", Icono: Lightbulb, texto: "Actualización constante para adaptarnos a nuevas tecnologías y tendencias digitales." },
  { titulo: "Seguridad", Icono: ShieldCheck, texto: "Fomentamos buenas prácticas de privacidad y protección de datos personales." },
];

export default function Presentacion() {
  const portada = PORTADAS_MODULOS[8];
  return (
    <div className="experiencia-alumno presentacion">
      <header className="experiencia-portada presentacion-portada">
        <img className="experiencia-portada__imagen" src={portada.src} alt="" width="900" height="600" />
        <div className="experiencia-portada__texto">
          <p className="experiencia-etiqueta"><GraduationCap size={18} aria-hidden="true" /> Conoce ÁGORA</p>
          <h1>Conecta con la tecnología.<br />Abre nuevas posibilidades.</h1>
          <p>Una plataforma educativa accesible para aprender a utilizar las herramientas de comunicación digital en tu vida personal, académica y profesional.</p>
          <Link className="experiencia-boton experiencia-boton--claro" to="/contenidos">Explorar los cursos <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        <div className="presentacion-sello"><BookOpen size={24} aria-hidden="true" /><span>Aprende a tu ritmo<strong>Habilidades para tu día a día</strong></span></div>
      </header>

      <section className="presentacion-cifras" aria-label="Nuestra propuesta de aprendizaje">
        <div><strong>{MODULOS.length}</strong><span>Módulos para explorar</span></div>
        <div><strong>{TOTAL_CONTENIDOS}</strong><span>Contenidos para aprender</span></div>
        <div><ShieldCheck size={27} aria-hidden="true" /><span>Formación práctica y segura</span></div>
      </section>

      <section aria-labelledby="presentacion-proposito">
        <div className="experiencia-seccion"><p className="experiencia-etiqueta">Aprender con propósito</p><h2 id="presentacion-proposito">La tecnología, más cerca de ti.</h2><p>Te acompañamos para que cada herramienta se convierta en una oportunidad.</p></div>
        <div className="presentacion-proposito">
          <article className="experiencia-tarjeta"><span className="experiencia-icono"><Target size={24} aria-hidden="true" /></span><p className="presentacion-numero">01 / Nuestro compromiso</p><h3>Misión</h3><p>Brindar una formación clara, práctica y accesible sobre el uso de plataformas de comunicación digital, ayudando a los usuarios a interactuar de manera segura, responsable y eficiente mediante contenidos estructurados, simulaciones y evaluaciones.</p></article>
          <article className="experiencia-tarjeta"><span className="experiencia-icono"><Rocket size={24} aria-hidden="true" /></span><p className="presentacion-numero">02 / Hacia dónde vamos</p><h3>Visión</h3><p>Ser una plataforma educativa digital de referencia que impulse el aprendizaje tecnológico, promoviendo el uso consciente de las plataformas de comunicación y fortaleciendo habilidades digitales clave para la vida académica y profesional.</p></article>
        </div>
      </section>

      <section className="presentacion-valores" aria-labelledby="presentacion-valores">
        <div className="experiencia-seccion"><p className="experiencia-etiqueta">Lo que nos guía</p><h2 id="presentacion-valores">Nuestros valores</h2><p>Una experiencia de aprendizaje que pone a las personas primero.</p></div>
        <div className="presentacion-valores__grid">{valores.map(valor => <article className="experiencia-tarjeta" key={valor.titulo}><span className="experiencia-icono"><valor.Icono size={22} aria-hidden="true" /></span><h3>{valor.titulo}</h3><p>{valor.texto}</p></article>)}</div>
      </section>

      <section className="presentacion-invitacion" aria-labelledby="presentacion-comenzar"><div><p className="experiencia-etiqueta">Tu siguiente paso</p><h2 id="presentacion-comenzar">Haz espacio para una nueva habilidad.</h2><p>Elige un curso, explora sus contenidos y comienza tu recorrido.</p></div><Link className="experiencia-boton" to="/contenidos">Ver mi temario <ArrowRight size={18} aria-hidden="true" /></Link></section>
      <p className="experiencia-credito">Fotografía de <a href={portada.fuente} target="_blank" rel="noreferrer">Pexels</a>.</p>
    </div>
  );
}
