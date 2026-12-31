// Das Menü in der Kopfzeile, auf allen Seiten gleich.
(() => {
  'use strict';
  const menu = document.getElementById('menu'),
    links = document.getElementById('links');
  menu.hidden = false;
  function toggle(on) {
    menu.setAttribute('aria-expanded', String(on));
    menu.setAttribute('aria-label', on ? 'Menü schließen' : 'Menü öffnen');
    links.classList.toggle('open', on);
  }
  menu.addEventListener('click', () => {
    const open = !links.classList.contains('open');
    toggle(open);
    if (open) links.querySelector('a').focus({ preventScroll: true });
  });
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) toggle(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      toggle(false);
      menu.focus();
    }
  });
})();
