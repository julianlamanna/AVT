// FPO = contenido de muestra, pendiente de revisión y aprobación institucional.
// Todas las fechas editoriales de muestra son ficticias; nunca son fechas de eventos confirmados.
export const site = {
  shortName: 'AVT',
  name: 'Asociación de Víctimas de Tránsito',
  description: 'Prevención, educación vial, concientización y comunidad en Argentina. La experiencia de las víctimas de tránsito transformada en acciones para cuidar la vida.',
  motto: 'Prevenir para llegar. Llegar para vivir.',
  canonicalBase: 'https://dev.avt.org.ar', // Subdominio de desarrollo autorizado; mantiene noindex.
  history: 'Comenzamos esta actividad a partir del fallecimiento de Kevin Sedano, de 14 años, sobre la Av. del Libertador, en Vicente López, Buenos Aires. Esa experiencia nos impulsa a convertir el dolor de la pérdida en prevención.',
};
export const categories = ['Todas', 'Prevención vial', 'Interés general', 'Historias', 'Víctimas de tránsito', 'Educación', 'Novedades', 'Eventos'];
export const pillars = [
  { id: 'prevencion', title: 'Prevención', icon: 'route', text: 'Pequeñas decisiones que hacen más seguro cada camino.', href: '#prevencion' },
  { id: 'educacion', title: 'Educación', icon: 'book-open', text: 'Aprender a movernos también es aprender a cuidarnos.', href: '#educacion' },
  { id: 'concientizacion', title: 'Concientización', icon: 'lightbulb', text: 'Una mirada más atenta puede cambiarlo todo.', href: '#concientizacion' },
  { id: 'comunidad', title: 'Comunidad', icon: 'people-group', text: 'Un camino compartido, un compromiso de todos.', href: '#comunidad' },
];
export const prevention = [
  { id: 'velocidad', title: 'Velocidad responsable', icon: 'gauge-high', text: 'Darnos tiempo para llegar es darnos tiempo para cuidar.', body: 'Planificar un viaje sin apuro nos ayuda a prestar atención al entorno. Este espacio reunirá material educativo aprobado sobre velocidad, anticipación y convivencia vial.' },
  { id: 'alcohol', title: 'Alcohol cero al volante', icon: 'wine-glass-empty', text: 'Si vas a conducir, elegí no tomar alcohol.', body: 'Organizar cómo volver antes de salir forma parte del cuidado. Este espacio desarrollará propuestas educativas sobre alcohol y conducción, sin sustituir la normativa aplicable en cada jurisdicción.' },
  { id: 'cinturon', title: 'Uso del cinturón', icon: 'car-side', text: 'Un hábito de cuidado, en cada viaje y en cada asiento.', body: 'El cuidado empieza antes de poner el vehículo en marcha. Aquí se incorporará material revisado sobre el uso del cinturón y los sistemas de retención adecuados.' },
  { id: 'casco', title: 'Casco y protección', icon: 'helmet-safety', text: 'Prepararte para el camino también es parte del viaje.', body: 'La protección personal merece un lugar en nuestras conversaciones cotidianas. Próximamente, material aprobado sobre casco, ajuste y elementos de protección.' },
  { id: 'peatones', title: 'Peatones y ciclistas', icon: 'person-biking', text: 'La calle es un espacio que compartimos.', body: 'Reconocer a quienes caminan o se mueven en bicicleta nos invita a mirar con más atención. Aquí reuniremos contenidos sobre convivencia y respeto en el espacio público.' },
  { id: 'celular', title: 'Uso responsable del celular', icon: 'mobile-screen-button', text: 'Que tu atención esté donde más importa.', body: 'Los mensajes pueden esperar. Este espacio propondrá conversaciones y actividades educativas sobre distracciones y atención durante los desplazamientos.' },
];
export const notes = [
  { id: 1, slug: 'cada-viaje-empieza-antes-de-salir', title: 'Cada viaje empieza antes de salir.', excerpt: 'El cuidado también está en esos pequeños momentos previos a ponernos en movimiento.', category: 'Prevención vial', date: '2026-09-08', image: 'camino.webp', alt: 'Camino arbolado iluminado por el sol.', featured: true, fpo: true },
  { id: 2, slug: 'educacion-vial-una-conversacion-cotidiana', title: 'La educación vial empieza en lo cotidiano.', excerpt: 'En casa, en la escuela y en la calle: siempre hay una oportunidad para aprender a cuidarnos.', category: 'Educación', date: '2026-09-05', image: 'educacion.webp', alt: 'Personas participando de una actividad educativa.', featured: true, fpo: true },
  { id: 3, slug: 'una-ciudad-para-compartir', title: 'Una ciudad para compartir.', excerpt: 'Mirar a quienes caminan y pedalean es el primer paso hacia una movilidad más humana.', category: 'Interés general', date: '2026-09-02', image: 'bicicleta.webp', alt: 'Bicicleta estacionada junto a una pared.', featured: true, fpo: true },
  { id: 4, slug: 'historias-que-abren-conversaciones', title: 'Historias que abren conversaciones.', excerpt: 'Un espacio para escuchar, recordar y transformar lo aprendido en prevención.', category: 'Historias', date: '2026-08-28', image: 'comunidad.webp', alt: 'Familia compartiendo un momento al aire libre.', featured: false, fpo: true },
  { id: 5, slug: 'recordar-tambien-es-cuidar', title: 'Recordar también es cuidar.', excerpt: 'La memoria como punto de encuentro para construir caminos más seguros.', category: 'Víctimas de tránsito', date: '2026-08-24', image: 'camino.webp', alt: 'Luz natural sobre un camino rodeado de árboles.', featured: false, fpo: true },
  { id: 6, slug: 'un-nuevo-espacio-para-encontrarnos', title: 'Un nuevo espacio para encontrarnos.', excerpt: 'Preparamos un lugar para acercar ideas, recursos y conversaciones sobre prevención.', category: 'Novedades', date: '2026-08-20', image: 'encuentro.webp', alt: 'Personas reunidas alrededor de una mesa.', featured: false, fpo: true },
  { id: 7, slug: 'aprender-en-comunidad', title: 'Aprender en comunidad.', excerpt: 'Ideas para compartir una conversación sobre movilidad en escuelas e instituciones.', category: 'Eventos', date: '2026-08-16', image: 'educacion.webp', alt: 'Espacio de formación con asistentes.', featured: false, fpo: true },
  { id: 8, slug: 'bajar-el-ritmo', title: 'Bajar el ritmo, prestar atención.', excerpt: 'El valor de vivir nuestros recorridos con más tiempo y una mirada atenta.', category: 'Prevención vial', date: '2026-08-12', image: 'ciudad.webp', alt: 'Calle urbana vista desde una perspectiva amplia.', featured: false, fpo: true },
  { id: 9, slug: 'el-ejemplo-tambien-educa', title: 'El ejemplo también educa.', excerpt: 'Lo que hacemos cada día puede invitar a otros a moverse con más cuidado.', category: 'Educación', date: '2026-08-08', image: 'comunidad.webp', alt: 'Encuentro familiar en un entorno verde.', featured: false, fpo: true },
];
export const stories = [
  { id: 1, slug: 'historia-fpo-01', title: 'Historia FPO 01', category: 'Memoria y compromiso', excerpt: 'Un espacio para una historia que nos invite a mirar el camino con más conciencia.', image: 'comunidad.webp', alt: 'Imagen ilustrativa de una familia al aire libre; no representa a protagonistas reales.', fpo: true },
  { id: 2, slug: 'historia-fpo-02', title: 'Historia FPO 02', category: 'Aprendizajes compartidos', excerpt: 'Las experiencias que compartimos pueden convertirse en una forma de cuidarnos.', image: 'camino.webp', alt: 'Imagen ilustrativa de un camino arbolado.', fpo: true },
  { id: 3, slug: 'historia-fpo-03', title: 'Historia FPO 03', category: 'Comunidad', excerpt: 'Un lugar para las voces que transforman la experiencia en compromiso cotidiano.', image: 'encuentro.webp', alt: 'Imagen ilustrativa de una reunión; no representa una actividad de AVT.', fpo: true },
];
export const events = [
  { id: 1, slug: 'dia-mundial-en-recuerdo-2026', title: 'Día Mundial en Recuerdo de las Víctimas de Tránsito', category: 'Memoria y conciencia', date: '2026-11-15', time: null, location: null, image: 'camino.webp', alt: 'Un camino tranquilo entre árboles.', excerpt: 'Una fecha para recordar, acompañar y renovar nuestro compromiso con la vida y la prevención.', fpo: false, status: 'Efeméride internacional', additional: 'Se conmemora el tercer domingo de noviembre. La fecha corresponde a la efeméride internacional; no implica una actividad organizada ni confirmada por AVT. Horario, sede y eventual participación institucional: a confirmar.', source: 'https://press.un.org/en/2005/ga10409.doc.htm' },
  { id: 2, slug: 'charlas-de-educacion-vial', title: 'La prevención se aprende en comunidad.', category: 'Charla', date: null, time: null, location: null, image: 'educacion.webp', alt: 'Fotografía ilustrativa de una charla educativa.', excerpt: 'Espacio de muestra para futuras charlas de educación vial en escuelas e instituciones.', fpo: true, status: 'FPO · Fecha a confirmar' },
  { id: 3, slug: 'taller-de-prevencion', title: 'Pequeños hábitos, caminos más seguros.', category: 'Taller', date: null, time: null, location: null, image: 'bicicleta.webp', alt: 'Bicicleta estacionada.', excerpt: 'Propuesta de muestra para un taller participativo de prevención.', fpo: true, status: 'FPO · Fecha a confirmar' },
  { id: 4, slug: 'encuentro-con-organizaciones', title: 'Encontrarnos para seguir cuidando.', category: 'Encuentro', date: null, time: null, location: null, image: 'encuentro.webp', alt: 'Imagen ilustrativa de un encuentro en una mesa.', excerpt: 'Espacio reservado para una futura conversación entre organizaciones.', fpo: true, status: 'FPO · Fecha a confirmar' },
  { id: 5, slug: 'campana-de-concientizacion', title: 'Una mirada más atenta.', category: 'Campaña', date: null, time: null, location: null, image: 'ciudad.webp', alt: 'Vista de una calle de la ciudad.', excerpt: 'Contenido de muestra para una campaña de concientización vial.', fpo: true, status: 'FPO · Fecha a confirmar' },
];
