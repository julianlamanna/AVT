'use strict';

for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const slides = [...gallery.querySelectorAll('figure')];
  const controls = gallery.querySelector('.gallery-controls');
  let current = 0;
  function show(step) {
    slides[current].hidden = true;
    current = (current + step + slides.length) % slides.length;
    slides[current].hidden = false;
  }
  for (const button of controls.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => show(Number(button.dataset.step)));
  }
  controls.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') show(1);
    if (event.key === 'ArrowLeft') show(-1);
  });
  controls.hidden = false;
}
