import { site } from '../data/content.mjs';

const team = [
  ['Viviam Perrone', 'Presidenta'],
  ['Mónica Grillo', 'Secretaria'],
  ['Natalio Nicodemo', 'Abogado en siniestros viales'],
  ['Walter Gorbak', 'Licenciado en Criminalística'],
  ['Silvia Fredes', 'Madres del Dolor'],
];

function portrait(name, file) {
  if (file) return `<img class="team-portrait" src="/assets/images/${file}" width="56" height="56" alt="">`;
  const initials = name.split(' ').map(word => word[0]).join('');
  return `<span class="team-portrait" aria-hidden="true">${initials}</span>`;
}

export function teamSection() {
  return `<section class="section surface-sage" id="quienes-somos" aria-labelledby="titulo-quienes-somos">
    <div class="container">
      <div class="team-overview">
        <div class="team-intro">
          <span class="brand brand-ar" aria-hidden="true">
            <img class="brand-logo" src="/assets/images/avt-horizontal.svg" width="1062" height="462" alt="">
            <span class="brand-country">de Argentina</span>
          </span>
          <h2 id="titulo-quienes-somos">Quiénes somos</h2>
          <p>Somos la <strong>Asociación de Víctimas de Tránsito de Argentina</strong>. Trabajamos para reducir los riesgos en calles y rutas, acompañar a las familias y construir una cultura de cuidado compartido.</p>
        </div>
        <div class="team-photo" role="group" aria-roledescription="carrusel" aria-label="Fotos del equipo de AVT">
          <div class="team-slides" aria-atomic="true">
            <img src="/assets/images/avt-equipo-casa-rosada.webp" width="866" height="1280"
              alt="Tres integrantes del equipo de AVT frente a la Casa Rosada." decoding="async">
            <img src="/assets/images/avt-equipo-encuentro.webp" width="960" height="1280"
              alt="Cinco personas posan juntas. La mujer del centro sostiene un retrato de Kevin Sedano." decoding="async" aria-hidden="true">
          </div>
          <div class="team-controls" hidden>
            <button type="button" data-playback aria-label="Pausar presentación"><i class="fa-solid fa-pause" aria-hidden="true"></i></button>
            <button type="button" data-step="-1" aria-label="Foto anterior"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
            <span class="team-count">1 / 2</span>
            <button type="button" data-step="1" aria-label="Foto siguiente"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
          </div>
        </div>
        <div class="team-roster" id="equipo">
          <h3>Nuestro equipo</h3>
          <dl>${team.map(([name, role, file]) => `<div><dt>${portrait(name, file)}${name}</dt><dd>${role}</dd></div>`).join('')}</dl>
        </div>
      </div>
      <div class="team-history" id="nuestra-historia">
        <div>
          <p class="eyebrow">Nuestra historia</p>
          <h2>Convertir el dolor en compromiso.</h2>
        </div>
        <div>
          <p>${site.history}</p>
          <p>La empatía y la experiencia directa orientan nuestro trabajo. Prevenimos siniestros viales, educamos y construimos comunidad.</p>
        </div>
      </div>
    </div>
  </section>`;
}
