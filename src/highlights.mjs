import { highlights } from '../data/original.mjs';

export function featuredEvents({ url, icon, demo }) {
  const month = new Intl.DateTimeFormat('es-AR', { month: 'short', timeZone: 'UTC' });
  return `<section class="featured-events" aria-labelledby="agenda-destacada">
    <div class="container">
      <h2 class="visually-hidden" id="agenda-destacada">Eventos destacados</h2>
      ${highlights.map((event, i) => `
        <a href="${url('eventos/' + event.slug + '/')}" class="featured-event">
          <time datetime="${event.date}">
            <span>${event.date.slice(-2)}</span>
            ${month.format(new Date(event.date))} ${event.date.slice(0,4)}
          </time>
          <div>
            <p class="eyebrow" data-event-day="${event.date}">${!demo ? event.category : i === 0 ? 'Próximo evento' : 'Evento pasado'}</p>
            <h3>${event.title}</h3>
            <p class="event-summary">${event.excerpt}</p>
          </div>
          ${icon('arrow-right')}
        </a>`).join('')}
    </div>
  </section>`;
}

export function highlightPage(event, { pageHero, fmtDate, link, icon, demo }) {
  return `${pageHero(event.category, event.title, event.excerpt, [['Eventos', 'eventos/'], [event.title]])}
    <article class="container listing-section">
      <div class="prose">
        <dl class="event-facts">
          <div><dt>${icon('calendar-days')} Fecha</dt><dd><time datetime="${event.date}">${fmtDate(event.date)}</time></dd></div>
          ${event.location || demo
            ? `<div><dt>${icon('location-dot')} Lugar</dt><dd>${event.location || 'A confirmar'}</dd></div>`
            : `<div><dt>${icon('calendar-days')} Actividad</dt><dd>${event.category}</dd></div>`}
          ${demo && !event.location ? `<div><dt>${icon('clock')} Hora</dt><dd>A confirmar</dd></div>` : ''}
        </dl>
        <p>${event.additional}</p>
        ${event.source ? `<p><a href="${event.source}">Leer la convocatoria de Madres del Dolor en Cadena 3</a></p>` : ''}
        ${link('Consultar por este evento', 'contacto/?motivo=Eventos&evento=' + encodeURIComponent(event.title), 'button')}
        <div class="article-actions">
          ${link('Volver a la agenda', 'eventos/', 'button button-outline')}
          <button class="button" type="button" data-share>Compartir ${icon('share-nodes')}</button>
        </div>
        <p class="small-text" data-share-status role="status" aria-live="polite"></p>
      </div>
    </article>`;
}
