(() => {
  'use strict';
  const byId = (id) => document.getElementById(id);
  const clip = document.querySelector('.squatClip video');
  const toggle = byId('squatToggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let playClip = !motion.matches && !navigator.connection?.saveData;
  let visible = false;

  function playback() {
    if (visible && !document.hidden && playClip) clip.play().catch(() => {});
    else clip.pause();
  }
  function syncClip() {
    toggle.setAttribute('aria-label', clip.paused ? 'Kniebeuge abspielen' : 'Kniebeuge anhalten');
    toggle.querySelector('use').setAttribute('href', clip.paused ? '#play' : '#pause');
  }
  toggle.addEventListener('click', () => {
    playClip = clip.paused;
    playback();
  });
  clip.addEventListener('play', syncClip);
  clip.addEventListener('pause', syncClip);
  clip.controls = false;
  toggle.hidden = false;
  motion.addEventListener('change', () => {
    if (motion.matches) {
      playClip = false;
      playback();
    }
  });

  // watchOS-Originale mit Beispieldaten. Die Eingaben bleiben im aktuellen Durchgang.
  const face = document.querySelector('.lift');
  const screen = byId('liftScreen');
  const wheel = byId('liftWheel');
  const rest = byId('liftRest');
  const extra = byId('liftExtra');
  const next = byId('liftNext');
  const reset = byId('liftReset');
  const feedback = face.querySelector('.liftFeedback');
  const hint = byId('liftHint');
  const answers = feedback.querySelectorAll('button');
  let set = 1;
  let step = 'set';
  let extended = false;
  let loading = false;

  function photo(file, alt) {
    screen.src = 'img/kraft-uhr/' + file + '.png';
    screen.alt = alt;
  }
  function selectReps() {
    photo('zahl' + set + '-' + wheel.value, wheel.value + ' Wiederholungen');
    wheel.setAttribute('aria-valuetext', wheel.value + ' Wiederholungen');
  }
  function show(phase) {
    const focused = face.contains(document.activeElement) || document.activeElement === reset;
    step = face.dataset.step = phase;
    const counting = step === 'count';
    const resting = step === 'rest';
    const rating = step === 'feedback';
    next.hidden = rating;
    wheel.hidden = !counting;
    feedback.hidden = !rating;
    extra.hidden = rest.hidden = !resting;
    screen.hidden = resting;
    reset.hidden = step === 'set' && set === 1;
    if (!resting) rest.pause();

    if (step === 'set') {
      photo('satz' + set, 'Kniebeuge, Satz ' + set + ' von 2. Ziel sind zwölf Wiederholungen.');
      hint.textContent = 'Satz ' + set + ' von 2. Tippe auf „Fertig“.';
      next.setAttribute('aria-label', 'Fertig');
    } else if (counting) {
      wheel.value = '12';
      selectReps();
      hint.textContent = 'Wähle 10 bis 14 Wiederholungen und tippe auf „Eintragen“.';
      next.setAttribute('aria-label', 'Eintragen');
    } else if (resting) {
      extended = false;
      extra.disabled = false;
      hint.textContent = 'Verlängere die Pause mit „+30“ oder tippe auf „Weiter“.';
      next.setAttribute('aria-label', 'Weiter');
      startCountdown();
    } else if (rating) {
      photo('frage', 'Wie viele hättest du noch geschafft?');
      hint.textContent = 'Wie viele hättest du noch geschafft? Wähle auf der Uhr.';
    } else {
      photo('fertig', 'Geschafft! Beide Sätze sind abgeschlossen.');
      hint.textContent = 'Beide Sätze geschafft. Mit „Weiter“ beginnt das Beispiel von vorn.';
      next.setAttribute('aria-label', 'Weiter');
    }
    if (focused) {
      const current = rating ? answers[0] : counting ? wheel : next;
      current.focus({ preventScroll: true });
    }
  }

  // Der Timer ist ein Mitschnitt aus der Watch-App. Die letzten 45 Sekunden sind die reguläre Pause.
  function playRest() {
    if (step !== 'rest') return;
    if (visible && !document.hidden) rest.play().catch(() => {});
    else rest.pause();
  }
  function startCountdown() {
    if (step !== 'rest') return;
    if (rest.readyState < 1) {
      if (loading) return;
      loading = true;
      rest.addEventListener('loadedmetadata', () => {
        loading = false;
        startCountdown();
      }, { once: true });
      rest.load();
      return;
    }
    rest.currentTime = Math.max(0, rest.duration - (extended ? 75 : 45));
    playRest();
  }
  function continueSet() {
    set = 2;
    show('set');
  }
  function restart() {
    set = 1;
    show('set');
  }
  rest.addEventListener('error', () => {
    loading = false;
    if (step === 'rest') {
      extra.hidden = true;
      hint.textContent = 'Die Pause lässt sich mit „Weiter“ überspringen.';
    }
  });
  rest.addEventListener('ended', () => {
    if (step === 'rest') continueSet();
  });
  extra.addEventListener('click', () => {
    if (extended) return;
    extended = true;
    if (rest.readyState >= 1) rest.currentTime = Math.max(0, rest.currentTime - 30);
    next.focus({ preventScroll: true });
    extra.disabled = true;
    hint.textContent = '30 Sekunden länger. Mit „Weiter“ geht es zum zweiten Satz.';
  });
  next.addEventListener('click', () => {
    if (step === 'set') show('count');
    else if (step === 'count') show(set === 1 ? 'rest' : 'feedback');
    else if (step === 'rest') continueSet();
    else if (step === 'done') restart();
  });
  answers.forEach((button) => button.addEventListener('click', () => show('done')));
  wheel.addEventListener('input', selectReps);
  reset.addEventListener('click', restart);
  show('set');
  function sync() {
    playback();
    playRest();
  }
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(face.closest('figure'));
})();
