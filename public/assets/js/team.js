'use strict';

const slides = document.querySelector('.team-slides');
const photos = slides.querySelectorAll('img');
const controls = document.querySelector('.team-controls');
const playback = controls.querySelector('[data-playback]');
const count = controls.querySelector('.team-count');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0;
let playing = !reducedMotion.matches;
let inView = false;
let timer;

function schedule() {
  clearTimeout(timer);
  if (playing && inView && !document.hidden) timer = setTimeout(() => show(1), 6000);
}

function show(step) {
  photos[current].setAttribute('aria-hidden', 'true');
  current = (current + step + photos.length) % photos.length;
  photos[current].removeAttribute('aria-hidden');
  count.textContent = `${current + 1} / ${photos.length}`;
  schedule();
}

function setPlaying(value) {
  playing = value;
  playback.setAttribute('aria-label', playing ? 'Pausar presentación' : 'Reproducir presentación');
  playback.querySelector('i').className = playing ? 'fa-solid fa-pause' : 'fa-solid fa-play';
  slides.setAttribute('aria-live', playing ? 'off' : 'polite');
  schedule();
}

playback.addEventListener('click', () => setPlaying(!playing));
for (const button of controls.querySelectorAll('[data-step]')) {
  button.addEventListener('click', () => show(Number(button.dataset.step)));
}
controls.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight') show(1);
  if (event.key === 'ArrowLeft') show(-1);
});
controls.addEventListener('focusin', event => {
  if (event.target.matches(':focus-visible')) setPlaying(false);
});
reducedMotion.addEventListener('change', event => {
  if (event.matches) setPlaying(false);
});
document.addEventListener('visibilitychange', schedule);
new IntersectionObserver(([entry]) => {
  inView = entry.intersectionRatio >= .25;
  schedule();
}, { threshold: .25 }).observe(slides);

setPlaying(playing);
controls.hidden = false;
