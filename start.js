(() => {
  'use strict';
  document.documentElement.classList.remove('no-js');
  const byId = (id) => document.getElementById(id),
    all = (s) => Array.from(document.querySelectorAll(s));
  const menu = byId('menu'),
    links = byId('links');
  function toggleMenu(on) {
    menu.setAttribute('aria-expanded', String(on));
    menu.setAttribute('aria-label', on ? 'Menü schließen' : 'Menü öffnen');
    links.classList.toggle('open', on);
  }
  menu.addEventListener('click', () => {
    const open = !links.classList.contains('open');
    toggleMenu(open);
    if (open) links.querySelector('a').focus({ preventScroll: true });
  });
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  // Die Schrittlänge und die aktuelle Bewegung bleiben beim Wechsel der Bahn erhalten.
  const motion = matchMedia('(prefers-reduced-motion: reduce)'),
    header = document.querySelector('header'),
    straight = document.querySelector('#kopfbahn .straight'),
    headDots = all('.straight i'),
    controls = [byId('run-toggle'), byId('head-toggle')],
    lap = byId('lap'),
    dots = all('#dots circle'),
    len = lap.getTotalLength(),
    scene = byId('scene'),
    stadium = byId('stadium'),
    phone = scene.querySelector('.phone'),
    offsets = [0, 55, 125]; // Marc, du, Jana
  let distance = -320,
    straightDistance = 0,
    frame,
    lastTime,
    render3d;
  let docked = false,
    paused = motion.matches,
    loading = false;
  let needsModels = Boolean(window.WebGL2RenderingContext && !navigator.connection?.saveData);
  const perspective = 1500;
  let width,
    straightWidth,
    dockAt,
    tiltAt,
    tilt = 0;

  // Die Bahn liegt in der geneigten Ebene. Nur den Fußpunkt projizieren, damit
  // die Beine die Spur treffen und die Läufer beim Kippen aufrecht bleiben.
  function ovalPoints(use3d) {
    const cos = Math.cos(tilt),
      sin = Math.sin(tilt);
    const at = (n) => lap.getPointAtLength(((n % len) + len) % len);
    return offsets.map((offset, i) => {
      const d = distance + offset;
      const p = at(d),
        q = at(d + 1);
      const angle = Math.atan2(q.y - p.y, q.x - p.x);
      const lane = (i - 1) * 11;
      const x = p.x - Math.sin(angle) * lane,
        y = p.y + Math.cos(angle) * lane;
      if (!use3d || !tilt) return { x, y, angle, d };
      const dy = y - 227.5;
      const depth = (sin * width) / (640 * perspective);
      const scale = 1 / (1 - dy * depth);
      const dx = x - 320;
      return {
        x: 320 + dx * scale,
        y: 227.5 + dy * cos * scale,
        angle: Math.atan2(Math.sin(angle) * cos, Math.cos(angle) / scale + dx * depth * Math.sin(angle)),
        scale,
        d,
      };
    });
  }

  function draw() {
    const use3d = render3d && scene.classList.contains('ready');
    if (docked) {
      // Kleine Seitenansicht. Die Figuren verlassen die Gerade nacheinander.
      const points = offsets.map((offset, i) => ({
        x: ((straightDistance + straightWidth * 0.18 + i * 48) % (straightWidth + 48)) - 24,
        y: 72,
        angle: 0,
        d: distance + offset,
      }));
      if (use3d) render3d(points, true);
      else
        points.forEach(({ x }, i) => {
          headDots[i].style.left = 'calc(' + (100 * x) / straightWidth + '% - 4px)';
        });
      return;
    }
    const points = ovalPoints(use3d);
    if (use3d) render3d(points, false);
    else
      points.forEach(({ x, y }, i) => {
        dots[i].setAttribute('cx', x);
        dots[i].setAttribute('cy', y);
      });
  }

  function tick(now) {
    // Rund 18 Sekunden pro Runde. Nach einer Pause keine verstrichene Zeit nachholen.
    // Auf der kleinen Geraden reichen 30 Bilder pro Sekunde.
    if (docked && lastTime != null && now - lastTime < 32) {
      frame = requestAnimationFrame(tick);
      return;
    }
    if (lastTime != null) {
      const step = (len * Math.min(now - lastTime, 100)) / 18000;
      distance += step;
      if (docked) straightDistance += step;
    }
    lastTime = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  async function loadModels() {
    loading = true;
    try {
      const { starte } = await import('./laeufer3d.js?v=kopf');
      render3d = await starte(scene, straight, draw);
      scene.classList.add('ready');
      straight.classList.add('ready');
      draw();
    } catch {
      // Ohne WebGL bleiben auf beiden Bahnen die drei farbigen Punkte.
      scene.classList.remove('ready');
      straight.classList.remove('ready');
    } finally {
      needsModels = false;
      loading = false;
      syncRun();
    }
  }

  function syncRun() {
    cancelAnimationFrame(frame);
    lastTime = frame = null;
    if (paused || document.hidden || loading) return;
    if (needsModels) loadModels();
    else frame = requestAnimationFrame(tick);
  }

  function updateTrack() {
    const scroll = Math.max(0, window.scrollY);
    const amount = motion.matches ? 0 : 1 - Math.pow(1 - Math.min(1, scroll / tiltAt), 2);
    const angle = (amount * 62 * Math.PI) / 180;
    const showHeader = scroll >= dockAt && (!motion.matches || !paused);
    if (angle === tilt && docked === showHeader) return;
    tilt = angle;
    stadium.style.transform = tilt ? 'perspective(' + perspective + 'px) rotateX(' + tilt + 'rad)' : '';
    // Der Pausenknopf sitzt im Zipfel der Sprechblase und kippt mit der Ebene mit.
    const near = 1 / (1 - (186.5 * Math.sin(tilt) * width) / (640 * perspective));
    controls[0].style.left = 50 - 29.6 * near + '%';
    controls[0].style.top = 50 + 41 * Math.cos(tilt) * near + '%';
    phone.style.translate = tilt ? '0 ' + -7 * amount + '%' : '';
    const changed = docked !== showHeader;
    docked = showHeader;
    header.classList.toggle('angedockt', docked);
    // Bei laufender Animation zeichnet tick bereits pro Bild.
    if (changed || paused || loading || frame == null) draw();
  }

  function measure() {
    const bounds = scene.getBoundingClientRect();
    const top = bounds.top + window.scrollY - header.offsetHeight;
    document.documentElement.style.setProperty('--head-height', header.offsetHeight + 'px');
    width = bounds.width;
    straightWidth = (76 * Math.max(1, straight.clientWidth)) / (straight.clientHeight || 42);
    tiltAt = Math.max(220, top + bounds.height * 0.25) / 1.5;
    dockAt = Math.max(tiltAt, top + bounds.height * 0.59);
    updateTrack();
    draw();
  }

  function setPaused(value) {
    paused = value;
    const label = paused ? 'Läufer starten' : 'Läufer pausieren';
    for (const toggle of controls) {
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
      toggle.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
    }
    updateTrack();
    syncRun();
  }

  controls.forEach((button) => button.addEventListener('click', () => setPaused(!paused)));
  motion.addEventListener?.('change', () => setPaused(motion.matches));
  document.addEventListener('visibilitychange', syncRun);
  window.addEventListener('scroll', updateTrack, { passive: true });
  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(measure);
    [scene, header, straight, scene.parentElement].forEach((el) => resize.observe(el));
  }
  measure();
  setPaused(paused);

  // Woche in Minuten. Die Planänderung nach zwei kurzen Nächten ist ein Vorschlag.
  const portraits = all('.duo img').map((n) => n.getAttribute('src')),
    days = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
    mins = [0, 40, 0, 45, 0, 30, 75],
    types = ['frei', 'locker', 'frei', 'Tempo', 'frei', 'locker', 'lang'];
  const names = ['Jana', 'Marc'];
  const colors = { Tempo: '#c55732', lang: 'var(--long-run)', ruhiger: 'var(--warm-run)', locker: '#589d79' };
  const cases = {
    sleep: [
      0,
      'Donnerstag',
      'Vorschlag von Jana',
      '45 Min. Tempo',
      '45 Min. locker',
      '„Du hast zwei Nächte kurz geschlafen. Wollen wir das Tempo heute locker laufen?“',
      'Du entscheidest, ob du den Vorschlag übernimmst.',
    ],
    hot: [
      1,
      'Donnerstag',
      '27 °C',
      '45 Min. Tempo',
      '45 Min. ruhiger',
      '„Heute sind es 27 Grad. Wir laufen dasselbe, nur ruhiger.“',
      'Ab 25 °C setzt die App dein Zieltempo sechs Prozent langsamer an. Die Pulsgrenze bleibt gleich.',
    ],
    skip: [
      0,
      'Dienstag',
      'Lauf ausgefallen',
      '40 Min. locker',
      'Entfällt',
      '„Ein Lauf ist ausgefallen, das macht nichts. Wir machen im Plan einfach weiter.“',
      'Der lockere Dienstag entfällt ohne Ersatz. Der lange Lauf am Sonntag bleibt im Plan.',
    ],
    back: [
      1,
      'Donnerstag',
      'Wiedereinstieg',
      '45 Min. Tempo',
      '45 Min. locker',
      '„Schön, dass du wieder da bist. Diese Woche kommen wir erst einmal locker rein.“',
      'Nach drei bis sieben Tagen Pause wird der erste schnelle Lauf zu einem lockeren.',
    ],
    base: [
      1,
      'Montag bis Sonntag',
      'Wie geplant',
      '',
      'Vier Läufe · 190 Min.',
      '„Vier Läufe, einer davon schnell, einer lang. Die meiste Zeit läufst du locker.“',
      'Das ist eine Beispielwoche. Dein Plan entsteht aus deinen Läufen, deinen Zielen und deinen Lauftagen.',
    ],
  };
  const columns = days.map((tag, i) => {
    let el = document.createElement('div');
    el.className = 'day';
    el.setAttribute('role', 'listitem');
    el.innerHTML =
      '<span class="duration"></span><span class="bar"></span><span class="how"></span><span class="weekday">' +
      tag +
      '</span>';
    byId('days').append(el);
    return el;
  });
  // Eine Entscheidung gilt nur für die gewählte Situation in der Beispielwoche.
  const decision = byId('decide'),
    yes = byId('yes'),
    no = byId('no');
  let answer = null;
  function paint(key, reply = null) {
    answer = reply;
    all('[data-event]').forEach((b) => b.setAttribute('aria-pressed', String(key === b.dataset.event)));
    let [coach, title, state, before, after, quote, help] = cases[key];
    const opted = key === 'sleep' && reply !== null;
    if (opted) {
      state = reply ? 'Vorschlag übernommen' : 'Wie geplant';
      if (!reply) {
        after = before;
        before = '';
      }
      help = reply
        ? 'Der Donnerstag ist jetzt ein lockerer Lauf. Der Rest deiner Woche bleibt gleich.'
        : 'Der Tempolauf am Donnerstag bleibt bestehen. An den anderen Tagen ändert sich nichts.';
    }
    byId('caption').textContent = title;
    byId('status').textContent = state;
    byId('change').innerHTML =
      (before ? '<s>' + before + '</s><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>' : '') +
      '<strong>' +
      after +
      '</strong>';
    byId('face').src = portraits[coach];
    byId('face').alt = names[coach];
    byId('quote').textContent = quote;
    byId('explain').textContent = help;
    const day = key === 'base' ? -1 : key === 'skip' ? 1 : 3;
    columns.forEach((el, i) => {
      let n = mins[i],
        type = types[i],
        cls = '',
        change = i === day;
      if (change) {
        if (key === 'skip') {
          type = 'entfällt';
          cls = 'gone';
        }
        if (key === 'hot') type = 'ruhiger';
        if (key === 'back' || (key === 'sleep' && reply !== false)) type = 'locker';
        if (key === 'sleep' && !opted) cls = 'offer';
      }
      el.classList.toggle('chosen', change);
      el.setAttribute('aria-label', days[i] + ', ' + type + (n ? ', ' + n + ' Minuten' : ''));
      let bar = el.children[1];
      bar.className = 'bar ' + cls;
      bar.style.setProperty('--height', n ? n * 0.66 + '%' : '4px');
      bar.style.setProperty('--hue', colors[type] || '#d7cbb9');
      el.children[0].textContent = n ? n + '′' : '';
      el.children[0].style.textDecoration = cls === 'gone' ? 'line-through' : 'none';
      el.children[2].textContent = type;
    });
    decision.hidden = key !== 'sleep';
    yes.textContent = opted ? 'Noch mal entscheiden' : 'Locker laufen';
    no.hidden = opted;
  }
  all('[data-event]').forEach((b) => b.addEventListener('click', () => paint(b.dataset.event)));
  yes.onclick = () => {
    paint('sleep', answer === null ? true : null);
    yes.focus({ preventScroll: true });
  };
  no.onclick = () => {
    paint('sleep', false);
    yes.focus({ preventScroll: true });
  };
  paint('sleep');
  // Nur der Name wechselt die Seitenfarbe. Beim Neuladen gilt wieder die Wahl aus dem HTML.
  const choices = all('.wahl');
  // Es spricht immer nur ein Coach.
  const profiles = all('.profile'),
    videos = all('.clip video');
  choices.forEach((choice) => {
    choice.disabled = false;
    choice.addEventListener('click', () => {
      if (choice.getAttribute('aria-pressed') === 'true') return;
      videos.forEach((video) => video.pause());
      document.documentElement.dataset.coach = choice.dataset.name.toLowerCase();
      choices.forEach((button) => button.setAttribute('aria-pressed', String(button === choice)));
    });
  });
  profiles.forEach((el, i) => {
    const v = videos[i],
      play = el.querySelector('.voice'),
      sound = el.querySelector('.sound'),
      name = sound.dataset.voice,
      original = sound.innerHTML;
    v.controls = false;
    function sync() {
      const playing = !v.paused && !v.ended;
      play.setAttribute('aria-label', name + (playing ? ' pausieren' : ' abspielen'));
      play.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
      sound.innerHTML = playing ? 'Pause' : original;
    }
    async function listen() {
      if (!v.paused) {
        v.pause();
        return;
      }
      videos.forEach((other) => {
        if (v !== other) other.pause();
      });
      v.muted = false;
      try {
        await v.play();
      } catch (err) {
        if (err.name !== 'AbortError') {
          sound.textContent = 'Video nicht abspielbar';
          play.hidden = true;
        }
      }
    }
    [play, sound, v].forEach((b) => b.addEventListener('click', listen));
    ['play', 'pause', 'ended'].forEach((event) => v.addEventListener(event, sync));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) videos.forEach((v) => v.pause());
  });
  // Originalanzeigen der Watch.
  const readings = [
    'Dein Puls liegt bei 127. Genau richtig für diesen lockeren Abschnitt.',
    'Dein Puls liegt bei 146. Die Uhr zeigt dir, dass du etwas ruhiger laufen solltest.',
    'Dein Tempo passt. Noch 55 Sekunden bis zum Ende des schnellen Abschnitts.',
  ];
  const screens = all('.mock .case img'),
    selects = all('[data-screen]');
  selects.forEach(
    (b, n) =>
      (b.onclick = () => {
        selects.forEach((item, i) => {
          item.setAttribute('aria-pressed', String(n === i));
          screens[i].hidden = i !== n;
          screens[i].classList.toggle('flick', i === n);
        });
        byId('reading').textContent = readings[n];
      }),
  );
})();
