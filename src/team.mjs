import { site } from '../data/content.mjs';
import { team } from '../data/original.mjs';

function portrait(name, file) {
  if (file) return `<img class="team-portrait" src="/assets/images/nosotros/${file}" width="56" height="56" alt="" decoding="async">`;
  const initials = name.split(' ').map(word => word[0]).join('');
  return `<span class="team-portrait" aria-hidden="true">${initials}</span>`;
}

function teamMember({ name, profileName = name, role, photo, bio }, index) {
  const id = 'perfil-' + index;
  const avatar = portrait(name, photo);
  return `<li>
    <button class="team-member" type="button" data-bs-toggle="modal" data-bs-target="#${id}" aria-haspopup="dialog" aria-controls="${id}">
      ${avatar}
      <span>
        <span class="team-name">${name}</span>
        <span class="team-role">${role}</span>
      </span>
      <span class="team-link"><span>Ver perfil</span><i class="fa-solid fa-plus" aria-hidden="true"></i></span>
    </button>
    <div class="modal team-profile" id="${id}" tabindex="-1" aria-labelledby="${id}-nombre" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <span class="eyebrow">Nuestro equipo</span>
            <button class="icon-button" type="button" data-bs-dismiss="modal" aria-label="Cerrar perfil"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
          </div>
          <div class="modal-body" tabindex="0">
            <div class="team-identity">
              ${avatar}
              <div>
                <h2 id="${id}-nombre">${profileName}</h2>
                <p class="team-role">${role}</p>
              </div>
            </div>
            ${bio.map(paragraph => `<p>${paragraph}</p>`).join('')}
          </div>
        </div>
      </div>
    </div>
  </li>`;
}

function groupPhoto(slug, width, alt, hidden = false) {
  const base = '/assets/images/equipo-avt-argentina-' + slug;
  return `<img src="${base}.webp" srcset="${base}-520.webp 520w, ${base}.webp ${width}w"
    sizes="(max-width: 767px) min(420px, 100vw - 36px), min(520px, 42vw)"
    width="${width}" height="1280" alt="${alt}" decoding="async"${hidden ? ' aria-hidden="true" fetchpriority="low"' : ''}>`;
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
            ${groupPhoto('casa-rosada', 866, 'Tres integrantes del equipo de AVT frente a la Casa Rosada.')}
            ${groupPhoto('recuerdo-kevin-sedano', 960, 'Cinco personas posan juntas. La mujer del centro sostiene un retrato de Kevin Sedano.', true)}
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
          <ul class="list-unstyled mb-0">${team.map(teamMember).join('')}</ul>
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
