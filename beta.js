// iPadOS meldet sich als Mac, erkennbar am Touchscreen; ein iPad bekommt den iPhone-Weg.
(() => {
  const s = document.getElementById('testen');
  if (!s) return;
  const ua = navigator.userAgent;
  const ipad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const erkannt = /iPhone|iPod|iPad/.test(ua) || ipad ? 'iphone' : /Android/.test(ua) ? 'android' : 'computer';
  const setze = (g) => {
    s.dataset.geraet = g;
    const t = s.querySelector('[data-text-' + g + ']');
    if (t) t.textContent = t.getAttribute('data-text-' + g);
  };
  const test = new URLSearchParams(location.search).get('geraet');
  setze(['android', 'iphone', 'computer'].includes(test) ? test : erkannt);
})();

// Später informiert werden: nur die E-Mail. Ohne Zieladresse (data-ziel) wird nichts gesendet.
(() => {
  const f = document.getElementById('wl-form');
  if (!f) return;
  const meldung = document.getElementById('wl-meldung'),
    knopf = f.querySelector('button');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (knopf.disabled) return;
    const mail = document.getElementById('wl-mail'),
      ok = document.getElementById('wl-ok');
    meldung.className = 'meldung';
    if (!mail.value.trim() || !mail.checkValidity()) {
      meldung.textContent = 'Bitte gib eine gültige E-Mail-Adresse ein.';
      mail.focus();
      return;
    }
    if (!ok.checked) {
      meldung.textContent = 'Bitte bestätige, dass wir deine Adresse dafür speichern dürfen.';
      ok.focus();
      return;
    }
    if (!f.dataset.ziel) {
      meldung.classList.add('gut');
      meldung.textContent =
        'So sieht es später aus. In dieser Vorschau wurde nichts gesendet und nichts gespeichert.';
      return;
    }
    try {
      // Die Liste führt Brevo. Erst der Klick in der Bestätigungsmail trägt die Adresse ein (Double-Opt-in).
      const d = new URLSearchParams({
        EMAIL: mail.value.trim(),
        BETA: 'nein',
        locale: 'de',
        html_type: 'simple',
        email_address_check: '',
      });
      knopf.disabled = true;
      const r = await fetch(f.dataset.ziel + '?isAjax=1', { method: 'POST', body: d });
      const a = r.ok ? await r.json() : {};
      if (!a.success) throw new Error(r.status);
      meldung.classList.add('gut');
      meldung.textContent =
        'Danke. Schau in dein Postfach und bestätige deine Adresse. Erst dann stehst du auf der Liste.';
      f.reset();
    } catch {
      meldung.textContent = 'Das hat nicht geklappt. Bitte versuch es später noch einmal.';
    }
    knopf.disabled = false;
  });
  // Erst mit aktivem Handler freigeben. So landet die E-Mail nie in einer URL.
  knopf.disabled = false;
})();
