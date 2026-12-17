import { site } from '../data/content.mjs';

const team = [
  ['Viviam Perrone', 'Presidenta'],
  ['Mónica Grillo', 'Secretaria'],
  ['Natalio Nicodemo', 'Abogado en siniestros viales'],
  ['Walter Gorbak', 'Licenciado en Criminalística'],
  ['Silvia Fredes', 'Madres del Dolor'],
];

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
        <figure class="team-photo">
          <img src="/assets/images/avt-equipo-casa-rosada.webp" width="866" height="1280"
            alt="Tres integrantes del equipo de AVT frente a la Casa Rosada." decoding="async">
        </figure>
        <div class="team-roster" id="equipo">
          <h3>Nuestro equipo</h3>
          <dl>${team.map(([name, role]) => `<div><dt>${name}</dt><dd>${role}</dd></div>`).join('')}</dl>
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
