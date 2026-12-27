'use strict';

const $ = id => document.getElementById(id);
const stage = $('stage');
const dialog = $('dialog');
const storageKey = 'winter-quiz-v2';
const audioKey = 'winter-quiz-v1-audio';
const read = key => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Local play remains available. */ }
}
const fresh = () => ({
  scene: 'lobby', round: 0, index: 0, teams: [], scores: [], unlocked: 0,
  shown: 0, review: 0, tie: 0, contenders: [], winners: [], timer: null, hidden: false
});
const preferences = { music: 65, clips: 80, muted: false, ...read(audioKey) };
let resume = read(storageKey);
let game = fresh();
let draft = ['', '', '', ''];
let secret = false;
let tieAnswer = false;
let tieDraft = {};
let tieMarks = new Set();
let dialogAction;
let navigationAt = -Infinity;
let epoch = 0;
let imageReady = false;
let clipMode = '';
let clipJob = 0;
let advanceTimeout = 0;
let previousSecond = null;
let musicId = null;
let musicChange = 0;
let audioContext;
let audioUnlocked = false;
let thawedNow = false;
const bed = new Audio();
const clip = new Audio();
const round = () => rounds[game.round];
const entry = () => round().items[game.index];
const maxScore = () => rounds.slice(0, 3).reduce((sum, item) => sum + item.items.length, 0) + game.shown;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const button = (label, action, options = '') => `<button type="button" data-act="${action}" ${options}>${label}</button>`;
const primary = (label, action, props = '') => button(label, action, `class="primary" ${props}`);
const navigation = (...buttons) => `<div class="actions">${buttons.filter(Boolean).join('')}</div>`;
const eyebrow = label => `<p class="eyebrow">${label}</p>`;
const queen = () => `<img class="queen" src="${media.character.file}" alt="Снежная королева с замороженным календарём">`;
const flags = (count, tokens = rounds.map(r => r.token)) => tokens.map((token, i) =>
  `<span class="shard ${i < count ? 'collected' : ''}"><span>${i < count ? token : '❄'}</span></span>`).join('');
const checkpoint = () => { if (game.scene !== 'lobby') save(storageKey, game); };
const timeLeft = () => Math.max(0, game.timer?.status === 'run' ? game.timer.until - Date.now() : game.timer?.remaining ?? round().seconds * 1000);

function applyAudio() {
  const song = media.music.find(track => track.id === musicId);
  bed.volume = preferences.muted ? 0 : (song?.suggestedVolume ?? 0) * preferences.music / 100;
  clip.volume = preferences.muted ? 0 : preferences.clips / 100;
  $('mute').textContent = preferences.muted ? '◖×' : '◖))';
  $('mute').setAttribute('aria-label', preferences.muted ? 'Включить звук' : 'Выключить звук');
  $('mute').setAttribute('aria-pressed', String(preferences.muted));
}
function musicForScene() {
  switch (game.scene) {
    case 'lobby': return 'lobby';
    case 'story': return 'freeze';
    case 'intro': return round().introMusic ?? round().music ?? null;
    case 'task': case 'reward':
      if (game.round === 3) return game.scene === 'task' && game.timer?.status === 'run' ? 'round4' : null;
      return round().music ?? null;
    case 'thawed': return 'thaw';
    case 'podium': return 'podium';
    default: return null;
  }
}
function syncMusic({ immediate = false, restart = false } = {}) {
  const next = audioUnlocked ? musicForScene() : null;
  if (next === musicId && !restart) {
    ++musicChange;
    applyAudio();
    return;
  }
  const revision = ++musicChange;
  const start = () => {
    if (revision !== musicChange) return;
    bed.pause();
    musicId = next;
    if (!next) return;
    const track = media.music.find(item => item.id === next);
    const sameTrack = bed.getAttribute('src') === track.file;
    if (!sameTrack || restart || next !== 'round4') bed.src = track.file;
    bed.loop = track.loop || game.scene === 'intro';
    if (next === 'round4' && game.scene === 'task' && !restart && game.timer) {
      bed.currentTime = Math.max(0, round().seconds - timeLeft() / 1000);
    }
    applyAudio();
    bed.play().catch(() => {});
  };
  if (immediate || bed.paused || bed.volume === 0 || game.round === 3) {
    start();
    return;
  }
  const initialVolume = bed.volume;
  const started = performance.now();
  function fade(now) {
    if (revision !== musicChange) return;
    const fraction = Math.max(0, Math.min(1, (now - started) / 180));
    bed.volume = preferences.muted ? 0 : initialVolume * (1 - fraction);
    if (fraction < 1) requestAnimationFrame(fade); else start();
  }
  requestAnimationFrame(fade);
}
function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    audioContext.resume().catch(() => {});
  } catch { /* A timer still completes silently if audio is unavailable. */ }
  syncMusic({ immediate: true });
}
function timerSound(end = false) {
  if (preferences.muted || !audioContext || preferences.clips === 0) return;
  const lastSeconds = Math.ceil(timeLeft() / 1000) <= 5;
  const hits = end ? [[0, 1100, .19], [.18, 1100, .42]] : [[0, lastSeconds ? 1050 : 810, .041]];
  hits.forEach(([delay, pitch, length]) => {
    const start = audioContext.currentTime + delay;
    const tone = audioContext.createOscillator();
    const level = audioContext.createGain();
    const volume = (end ? .56 : lastSeconds ? .34 : .22) * preferences.clips / 100;
    tone.type = end ? 'triangle' : 'sine';
    tone.frequency.setValueAtTime(pitch, start);
    tone.frequency.exponentialRampToValueAtTime(pitch * (end ? .64 : .74), start + length);
    level.gain.setValueAtTime(.001, start);
    level.gain.linearRampToValueAtTime(volume, start + .004);
    level.gain.exponentialRampToValueAtTime(.001, start + length);
    tone.connect(level).connect(audioContext.destination);
    tone.start(start);
    tone.stop(start + length + .01);
  });
}
function stopClip() {
  ++clipJob;
  clip.onended = null;
  clip.onerror = null;
  clip.pause();
  clipMode = '';
}
function playClip(item) {
  const duringTask = game.scene === 'task';
  stopClip();
  const job = clipJob;
  const failed = () => {
    if (job !== clipJob) return;
    stopClip();
    clipMode = 'error';
    refreshTask();
    if (game.scene === 'review') $('review-status').textContent = 'Не удалось воспроизвести запись. Можно повторить попытку.';
  };
  clip.src = item.file;
  applyAudio();
  clip.onerror = failed;
  clip.onended = () => {
    if (job !== clipJob) return;
    clipMode = '';
    if (duringTask && !game.timer) startTimer();
    refreshTask();
  };
  if (game.scene === 'review') $('review-status').textContent = '';
  clipMode = 'playing';
  refreshTask();
  clip.play().catch(failed);
}
function startTimer() {
  if (game.scene !== 'task' || game.timer?.status === 'run' || game.timer?.status === 'done') return;
  const remaining = game.timer?.remaining ?? round().seconds * 1000;
  const fromStart = !game.timer;
  game.timer = { status: 'run', remaining, until: Date.now() + remaining };
  previousSecond = Math.ceil(remaining / 1000);
  timerSound();
  if (game.round === 3) syncMusic({ immediate: true, restart: fromStart });
  checkpoint();
  refreshTask();
}
function pauseTimer() {
  if (game.timer?.status !== 'run') return;
  game.timer = { status: 'pause', remaining: timeLeft() };
  if (game.round === 3) syncMusic({ immediate: true });
  checkpoint();
  refreshTask();
}
function tick() {
  if (game.scene !== 'task' || game.timer?.status !== 'run') return;
  if (timeLeft() <= 0) {
    game.timer = { status: 'done', remaining: 0 };
    if (game.round === 3) syncMusic({ immediate: true });
    timerSound(true);
    checkpoint();
    if (game.round === 0) scheduleAdvance();
  } else {
    const second = Math.ceil(timeLeft() / 1000);
    if (second !== previousSecond) {
      previousSecond = second;
      timerSound();
    }
  }
  refreshTask();
}
setInterval(tick, 100);

function scheduleAdvance() {
  clearTimeout(advanceTimeout);
  advanceTimeout = setTimeout(() => {
    if (game.scene !== 'task' || game.round !== 0 || game.timer?.status !== 'done') return;
    navigationAt = performance.now();
    nextTask();
  }, 1800);
}
function route(scene, patch = {}) {
  ++epoch;
  clearTimeout(advanceTimeout);
  stopClip();
  secret = false;
  imageReady = false;
  if (scene !== 'tie' || game.scene !== 'tie' || patch.tie !== game.tie) {
    tieAnswer = false;
    tieDraft = {};
    tieMarks = new Set();
  }
  game = { ...game, ...patch, scene };
  render();
  checkpoint();
  syncMusic({ immediate: game.round === 1 && ['intro', 'task'].includes(scene) });
  if (scene === 'task') {
    if (game.round === 0 && game.timer?.status === 'done') scheduleAdvance();
    if (game.round === 1 && !game.timer) playClip(entry());
    if (game.round === 2) loadClue();
  }
  stage.focus({ preventScroll: true });
}
function task(index, patch = {}) {
  route('task', { index, timer: null, hidden: false, ...patch });
}
function calendar(warm = false) {
  return `<div class="calendar ${warm ? 'calendar-warm' : ''}" aria-label="${warm ? 'Календарь разморожен' : 'Школьный календарь заморожен'}">
    <div class="calendar-top">ШКОЛЬНЫЙ КАЛЕНДАРЬ</div>
    <div class="calendar-inner"><span aria-hidden="true">${warm ? '✷' : '❄'}</span><strong>${warm ? 'КАНИКУЛЫ' : 'ДЕКАБРЬ'}</strong>
    <small>${warm ? 'Можно выдыхать!' : 'Последний учебный день'}</small></div>
  </div>`;
}
function lobby() {
  return `<section class="lobby scene">
    <div class="lobby-main">
      ${eyebrow('❄ &nbsp; НОВОГОДНИЙ ШКОЛЬНЫЙ КВИЗ')}
      <h1 class="hero-title">Спасти<br><em>каникулы!</em></h1>
      <p class="lead">Школьный календарь замёрз.<br>Четыре испытания — и каникулы вернутся.</p>
      <form id="teams-form">
        <fieldset><legend>Названия команд</legend><div class="team-grid">${draft.map((name, i) =>
          `<label class="team-field"><span>${String(i + 1).padStart(2, '0')}</span><input aria-label="Команда ${i + 1}" name="team${i}" maxlength="32" placeholder="Команда ${i + 1}" value="${esc(name)}" required></label>`).join('')}</div></fieldset>
        <div class="actions"><button class="primary" type="submit">Начать игру <span aria-hidden="true">→</span></button>
        ${resume?.scene && resume.scene !== 'lobby' ? button('Продолжить игру', 'resume') : ''}</div>
      </form>
    </div>
    <div class="hero-art"><div class="halo"></div><div class="orbit"></div><span class="art-star star-one">✦</span><span class="art-star star-two">✧</span>${queen()}
      <div class="hero-caption"><span aria-hidden="true">❄</span><div><strong>Снежная королева</strong><small>Календарь подо льдом</small></div></div>
    </div>
  </section>`;
}
function story() {
  return `<section class="lobby scene story"><div class="lobby-main">
    ${eyebrow('❄ &nbsp; ПОСЛЕДНИЙ УЧЕБНЫЙ ДЕНЬ')}
    <h1>Ошибка!<br><em>Каникулы отменены!</em></h1>
    <p class="lead">Школьный календарь заморожен. Последний учебный день будет повторяться снова и снова, пока вы не пройдёте четыре испытания. Соберите ледяные фрагменты и верните каникулы!</p>
    ${navigation(primary('Начать испытания →', 'first'))}</div>
    <div class="hero-art"><div class="halo"></div>${queen()}<div class="story-calendar">${calendar()}</div></div></section>`;
}
function intro() {
  const isCharades = game.round === 3;
  const count = round().items.length;
  return `<section class="round-intro scene"><div>
    ${eyebrow(`РАУНД ${game.round + 1} ИЗ 4`)}<h1>${round().title}</h1><p class="lead">${round().rules}</p>
    <div class="metrics"><span><strong>${count}</strong> ${isCharades ? 'разные роли' : 'заданий'}</span><span><strong>${round().seconds} с</strong> ${isCharades ? 'на общий показ' : game.round === 1 ? 'на ответ после записи' : 'на задание'}</span><span><strong>${isCharades ? '1' : count}</strong> ${isCharades ? 'балл за свою роль' : 'баллов'}</span></div>
    ${navigation(button('← Назад', 'back'), primary('Начать раунд →', 'round-start'))}
    </div></section>`;
}
function picture(item, reveal = false) {
  if (!item.viewport || reveal) return `<img class="evidence" src="${item.file}" alt="${reveal ? esc(item.answer) : 'Визуальная улика'}">`;
  const [x, y, w, h] = item.viewport;
  const [width, height] = item.size;
  return `<div role="img" aria-label="Увеличенный фрагмент изображения" class="evidence crop" style="--crop-ratio:${w / h};--rotation:${item.rotation ?? 0}deg"><div class="crop-plane"><img src="${item.file}" alt="" style="width:${width / w * 100}%;left:${-x / w * 100}%;top:${-y / h * 100}%"></div></div>`;
}
function loadClue() {
  const image = stage.querySelector('.evidence img, img.evidence');
  const current = epoch;
  const ready = async () => {
    try { await image.decode(); } catch { /* Natural dimensions still indicate a loaded image. */ }
    if (epoch !== current || !image.naturalWidth || imageReady) return;
    imageReady = true;
    if (!game.timer) startTimer();
    refreshTask();
  };
  image.addEventListener('load', ready, { once: true });
  image.addEventListener('error', () => { if (current === epoch) $('task-status').textContent = 'Не удалось загрузить изображение.'; }, { once: true });
  if (image.complete && image.naturalWidth) ready();
}
function taskView() {
  const body = [
    () => `<div class="film-frame"><div class="film-holes"></div><p id="film-prompt">${game.hidden ? 'Описание скрыто' : esc(entry().prompt)}</p><div class="film-holes"></div></div>`,
    () => `<h1 class="question">${entry().prompt}</h1><div id="wave" class="wave" aria-hidden="true">${Array.from({ length: 19 }, (_, i) => `<i style="--i:${i};--h:${24 + 70 * Math.sin(Math.PI * (i + 1) / 20) * (.6 + .4 * Math.cos(i * 1.8) ** 2)}%"></i>`).join('')}</div>`,
    () => `<div class="clue-body"><h1 class="question">${entry().prompt}</h1>${picture(entry())}</div>`,
    () => secret ? `<div class="secret"><h1 class="question">Секретные роли</h1><p>Каждый участник показывает свою роль только своей команде.</p><div class="role-grid">${roleCards()}</div></div>` :
      `<div class="safe"><span aria-hidden="true">✷</span><h1 class="question">Выберите по одному участнику от команды</h1><p>Четыре разные роли. Все показывают одновременно, каждый — своей команде.</p></div>`
  ][game.round]();
  const step = game.round === 3 ? 'ОБЩИЙ ПОКАЗ' : `ЗАДАНИЕ ${game.index + 1} / ${round().items.length}`;
  return `<section class="task scene"><div class="task-top"><div>${eyebrow(`РАУНД ${game.round + 1} / 4 &nbsp; · &nbsp; ${step}`)}<h2>${round().title}</h2></div>
    <div class="timer" id="timer" aria-label="Таймер"><strong id="clock"></strong><small id="timer-state" aria-live="polite"></small></div></div>
    <div class="task-body">${body}</div><div class="task-meta" id="task-status" role="status"></div>
    <div class="task-controls" id="task-controls"></div></section>`;
}
function roleCards() {
  return rounds[3].items.map((item, i) => `<article class="role-card"><h2>${esc(game.teams[i])}</h2><strong>${esc(item.answer)}</strong></article>`).join('');
}
function refreshTask() {
  if (game.scene !== 'task') return;
  const status = game.timer?.status;
  const seconds = Math.ceil(timeLeft() / 1000);
  const number = `0${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if ($('clock').textContent !== number) $('clock').textContent = number;
  const message = { run: 'На ответ', pause: 'Пауза', done: 'Время вышло!' }[status] ?? 'До старта';
  if ($('timer-state').textContent !== message) $('timer-state').textContent = message;
  $('timer').classList.toggle('expired', status === 'done');
  $('timer').classList.toggle('timer-urgent', Boolean(status) && seconds <= 5 && seconds > 0);
  $('timer').style.setProperty('--time', `${seconds / round().seconds * 100}%`);
  const playback = { playing: 'Слушайте фрагмент', error: 'Запись не запустилась. Попробуйте снова или запустите отсчёт вручную.' };
  const taskStatus = game.round === 1 ? playback[clipMode] ?? '' :
    game.round === 0 && status === 'done' ? (game.index + 1 === round().items.length ? 'Раунд завершён' : 'Следующее задание откроется автоматически') : '';
  if (game.round !== 2 && $('task-status').textContent !== taskStatus) $('task-status').textContent = taskStatus;
  $('wave')?.classList.toggle('playing', clipMode === 'playing');
  const timerButton = status === 'done' ? '' : button(status === 'run' ? 'Пауза' : status === 'pause' ? 'Продолжить' : 'Запустить таймер', 'timer');
  const controls = [
    () => [timerButton, !status && button('Скрыть описание и запустить таймер', 'hide-start'), button(game.hidden ? 'Показать описание' : 'Скрыть описание', 'toggle')],
    () => [(status || clipMode === 'error') && timerButton, clipMode === 'error' && !status && button('Запустить запись', 'retry-audio')],
    () => [imageReady && timerButton],
    () => secret ? [primary('Скрыть роли', 'conceal'), button('Печать карточек', 'roles')] :
      [!status && button('Показать секретные роли', 'secret'), timerButton, ['run', 'pause'].includes(status) && button('Закончить показ досрочно', 'early', 'class="quiet"')]
  ][game.round]();
  const last = game.round === 3 || game.index === round().items.length - 1;
  const nav = secret ? '' : navigation(button(game.index ? '← Предыдущее' : '← К правилам', 'back'), primary(last ? 'Завершить раунд →' : 'Следующее задание →', 'next', game.round === 3 && status !== 'done' ? 'disabled' : ''));
  const markup = navigation(...controls) + nav;
  if ($('task-controls').dataset.markup !== markup) {
    $('task-controls').innerHTML = markup;
    $('task-controls').dataset.markup = markup;
  }
}
function reward() {
  return `<section class="center scene reward">${eyebrow(`РАУНД ${game.round + 1} ЗАВЕРШЁН`)}<div class="reward-crystal">${flags(1, [round().token])}</div>
    <h1>Фрагмент найден!</h1><p class="lead">Собрано ${game.unlocked} из 4.</p>
    ${navigation(button('← К последнему заданию', 'back'), primary(game.round === 3 ? 'Собрать слово →' : 'К следующему раунду →', 'after-reward'))}</section>`;
}
function frozen() {
  return `<section class="center scene">${eyebrow('❄ &nbsp; ВСЕ ЧЕТЫРЕ ФРАГМЕНТА СОБРАНЫ')}
    ${calendar()}<h1>Какое слово спрятала Королева?</h1><div class="word">${flags(4)}</div>
    ${navigation(button('← Назад', 'back'), primary('Разморозить календарь', 'thaw'))}</section>`;
}
function garland() {
  return `<div class="garland" aria-hidden="true">${Array.from({ length: 13 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`;
}
function thawed() {
  return `<section class="center scene thawed ${thawedNow ? 'thaw-animation' : ''}">
    ${garland()}<div class="thaw-calendar">${calendar(true)}<div class="ice-cover" aria-hidden="true"><i></i><i></i><i></i></div></div>
    <div class="word aligned">${flags(4, ['КА','НИ','КУ','ЛЫ'])}</div>
    <h1>Каникулы спасены!</h1><p class="lead">Вы разморозили школьный календарь!</p>
    ${navigation(primary('Перейти к проверке →', 'check'))}</section>`;
}
function reviewPages() {
  return rounds.flatMap((r, ri) => {
    const items = ri === 3 && !game.shown ? [] : r.items;
    const size = ri === 2 ? 1 : 4;
    return Array.from({ length: Math.ceil(items.length / size) }, (_, page) => ({
      r, ri, offset: page * size, items: items.slice(page * size, (page + 1) * size)
    }));
  });
}
function showReview() {
  const pages = reviewPages();
  const page = pages[game.review];
  return `<section class="scene review">${eyebrow(`ПРОВЕРКА &nbsp; · &nbsp; ${game.review + 1} / ${pages.length}`)}
    <h1>${page.r.title}</h1>
    ${game.review === 0 ? '<p class="lead">Обменяйтесь бланками. За каждый правильный ответ — 1 балл.</p>' : ''}
    ${page.ri === 3 ? '<p>Каждая команда проверяет свою роль. За верный ответ — 1 балл.</p>' : ''}
    <div class="answer-grid ${page.ri === 2 ? 'visual-review' : ''}">${page.items.map((item, i) => {
      const n = page.offset + i;
      const zoom = page.ri === 2 && item.viewport;
      const zoomStyle = zoom ? reviewZoomStyle(item) : '';
      return `<article class="answer ${zoom ? 'zoom-answer' : ''}">
        <div class="answer-text"><span class="answer-number">${page.ri === 3 ? esc(game.teams[n]) : `№ ${n + 1}`}</span><div class="${zoom ? 'answer-reveal' : ''}"><h2>${esc(item.answer)}</h2>${item.note ? `<p>${esc(item.note)}</p>` : ''}</div>
        ${page.ri === 1 ? button('▶ Прослушать', 'review-audio', `data-item="${n}"`) : ''}</div>
        ${page.ri === 2 ? zoom ? `<div class="zoom-stack" style="${zoomStyle}">${picture(item, true)}${picture(item)}</div>` : picture(item, true) : ''}
      </article>`;
    }).join('')}</div><p id="review-status" role="status"></p>
    ${navigation(button('← Назад', 'back'), primary(game.review + 1 === pages.length ? 'Ввести баллы →' : 'Дальше →', 'review-next'))}</section>`;
}
function reviewZoomStyle(item) {
  const [x, y, w, h] = item.viewport;
  const [width, height] = item.size;
  return `--zoom-x:${50 - (x + w / 2) / width * 100}%;--zoom-y:${50 - (y + h / 2) / height * 100}%;--zoom-scale:${Math.min(width / w, height / h, 5)};--rotation:${item.rotation ?? 0}deg`;
}
function scores() {
  return `<section class="scene results">${eyebrow('ИТОГИ ИГРЫ')}<h1>Баллы команд</h1><p class="lead">Введите итоговую сумму по бланкам. Максимум — ${maxScore()}.</p>
    <form id="scores-form"><div class="score-grid">${game.teams.map((team, i) => `<label><span>${esc(team)}</span><input aria-label="Баллы команды ${esc(team)}" name="score${i}" type="number" step="1" min="0" max="${maxScore()}" required value="${esc(game.scores[i])}"></label>`).join('')}</div>
    <div class="actions">${button('← К проверке', 'back')}<button class="primary" type="submit">Подвести итоги →</button></div></form></section>`;
}
function tieView() {
  const [question, answer] = tieQuestions[game.tie];
  return `<section class="scene results">${eyebrow(`ДОПОЛНИТЕЛЬНЫЙ ВОПРОС ${game.tie + 1} / 3`)}<h1>${question}</h1>
    <p class="lead">Отвечают только команды, претендующие на первое место.</p>
    <form id="tie-form"><div class="score-grid">${game.contenders.map(i => game.tie === 2 ?
      `<label><span>${esc(game.teams[i])}</span><input aria-label="Ответ команды ${esc(game.teams[i])}" name="tie${i}" data-team="${i}" type="number" min="0" max="9007199254740991" step="1" value="${esc(tieDraft[i])}" placeholder="Ответ"></label>` :
      `<label class="check-team"><input type="checkbox" data-team="${i}" name="tie${i}" ${tieMarks.has(i) ? 'checked' : ''}><span>${esc(game.teams[i])}</span><small>Верный ответ</small></label>`).join('')}</div>
    ${tieAnswer ? `<p class="answer-inline">Ответ: <strong>${answer}</strong></p>` : ''}
    <div class="actions">${button('← Исправить баллы', 'edit-scores')}${!tieAnswer ? button('Показать ответ', 'tie-answer') : ''}
    <button class="primary" type="submit">Применить результат →</button></div></form></section>`;
}
function standings() {
  const rows = game.teams.map((name, i) => ({ name, i, score: game.scores[i], winner: game.winners.includes(i) }))
    .sort((a, b) => b.score - a.score || Number(b.winner) - Number(a.winner) || a.i - b.i);
  return rows.map((row, i) => ({
    ...row, place: 1 + rows.findIndex(other => other.score === row.score && other.winner === row.winner), order: i
  }));
}
function podium() {
  const rows = standings();
  const row = item => `<div class="podium-team ${item.winner ? 'winner' : ''}" style="--place:${item.place}">
    <span class="place">${item.place} место</span><strong>${esc(item.name)}</strong><small>${item.score} / ${maxScore()} баллов</small></div>`;
  return `<section class="scene center podium-scene">${garland()}${eyebrow('✷ &nbsp; НАГРАЖДЕНИЕ')}<h1>Пьедестал</h1>
    <div class="podium">${rows.slice(0, 3).map(row).join('')}</div><div class="fourth">${row(rows[3])}</div>
    <p class="prize">Поздравляем! Вы получаете купоны «Антидомашка» по информатике!</p>
    ${navigation(button('Исправить баллы', 'edit-scores'), button('Печать купонов', 'coupons'), primary('Новая игра', 'new'))}</section>`;
}
function render() {
  const theme = ['intro', 'task', 'reward'].includes(game.scene) ? round().theme :
    ['thawed', 'review', 'scores', 'tie', 'podium'].includes(game.scene) ? 'warm' : 'winter';
  document.body.dataset.theme = theme;
  document.body.dataset.scene = game.scene;
  const views = { lobby, story, intro, task: taskView, reward, frozen, thawed, review: showReview, scores, tie: tieView, podium };
  stage.innerHTML = views[game.scene]();
  $('progress').innerHTML = `<span class="progress-label">Ледяные фрагменты</span><div aria-label="Собрано ${game.unlocked} из 4">${flags(game.unlocked)}</div>`;
  if (game.scene === 'task') refreshTask();
  if (game.scene === 'thawed' && thawedNow || game.scene === 'podium') confetti();
}
function confetti() {
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = Array.from({ length: 42 }, (_, i) => `<i style="--x:${i * 73 % 100}%;--d:${(i * 17 % 20) / 10}s;--r:${i * 37}deg;--c:${i % 3}"></i>`).join('');
  stage.append(layer);
  setTimeout(() => layer.remove(), 6000);
}
function panel(title, content, action) {
  dialogAction = action;
  dialog.innerHTML = `<h2 id="dialog-title">${title}</h2>${content}`;
  if (!dialog.open) dialog.showModal();
}
function confirmAction(title, text, label, action) {
  panel(title, `<p>${text}</p>${navigation(button('Отмена', 'close', 'autofocus'), primary(label, 'confirm'))}`, action);
}
function closePanel() {
  dialog.close();
  dialogAction = null;
}
function printDocument(kind) {
  const block = $('print');
  if (kind === 'sheet') {
    block.innerHTML = `<h1>Спасти каникулы!</h1><p class="print-team">Команда _____________________________________________</p><div class="print-grid">
      ${rounds.map((r, i) => `<section><h2>${i + 1}. ${r.title}</h2>${i === 3 ? '<p>Роль вашей команды</p>' : ''}<ol>${'<li><span></span></li>'.repeat(i === 3 ? 1 : r.items.length)}</ol><p>Баллы __________</p></section>`).join('')}</div>
      <p class="print-total">Итого __________ из __________ баллов</p>`;
  } else if (kind === 'key') {
    block.innerHTML = `<h1>Спасти каникулы! — ключ учителя</h1><p>Один верный ответ — 1 балл. В «Крокодиле» каждая команда получает балл за свою роль. Роли приведены по порядку регистрации команд.</p>
      ${rounds.map((r, i) => `<section class="key-section"><h2>${i + 1}. ${r.title}</h2><ol>${r.items.map(item => `<li><strong>${esc(item.answer)}</strong>${item.note ? ` — ${esc(item.note)}` : ''}</li>`).join('')}</ol></section>`).join('')}
      <section class="key-section"><h2>Дополнительные вопросы</h2><ol>${tieQuestions.map(q => `<li>${q[0]} <strong>${q[1]}</strong></li>`).join('')}</ol></section>`;
  } else if (kind === 'roles') {
    block.innerHTML = `<h1>Новогодний крокодил</h1><div class="coupons print-roles">${roleCards()}</div>`;
  } else {
    block.innerHTML = `<div class="coupons">${Array.from({ length: 6 }, () => `<section><h2>АНТИДОМАШКА</h2><p>Освобождает от одного домашнего задания по информатике.</p><p>Имя: ____________________</p><p>Дата: ____________________</p><p>Подпись учителя: ____________________</p></section>`).join('')}</div>`;
  }
  window.print();
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    panel('Полноэкранный режим', '<p>Используйте F11, чтобы развернуть окно браузера.</p>' + navigation(primary('Закрыть', 'close')));
  }
}
function toggleTimer() {
  if (game.scene !== 'task' || secret || game.timer?.status === 'done') return;
  if (game.timer?.status === 'run') pauseTimer();
  else if (game.round === 0 || game.round === 3 || game.timer || game.round === 1 && clipMode === 'error') startTimer();
}
function nextTask() {
  if (game.scene !== 'task' || secret) return;
  if (game.round === 3) {
    if (game.timer?.status !== 'done') return;
    game.shown = 1;
    finishRound();
    return;
  }
  if (game.index + 1 === round().items.length) finishRound();
  else task(game.index + 1);
}
function finishRound() {
  route('reward', { unlocked: Math.max(game.unlocked, game.round + 1), timer: null, hidden: false });
}
function goBack() {
  if (secret) return;
  switch (game.scene) {
    case 'story': resume = { ...game }; route('lobby'); break;
    case 'intro':
      if (game.round === 0) route('story');
      else route('reward', { round: game.round - 1, index: rounds[game.round - 1].items.length - 1 });
      break;
    case 'task':
      if (game.index) task(game.index - 1);
      else route('intro', { timer: null, hidden: false });
      break;
    case 'reward': task(game.index); break;
    case 'frozen': route('reward', { round: 3, index: Math.max(0, game.shown - 1) }); break;
    case 'thawed': route('frozen'); break;
    case 'review':
      if (game.review) route('review', { review: game.review - 1 });
      else { thawedNow = false; route('thawed'); }
      break;
    case 'scores': route('review', { review: reviewPages().length - 1 }); break;
  }
}
function resumeGame() {
  if (!resume || resume.scene === 'lobby') return;
  game = { ...fresh(), ...resume };
  draft = game.teams.slice();
  if (game.timer?.status === 'run') {
    const remaining = timeLeft();
    game.timer = { status: remaining > 0 ? 'pause' : 'done', remaining };
  }
  route(game.scene);
}
function handle(action, target) {
  if (['next', 'back', 'round-start', 'after-reward', 'review-next'].includes(action)) {
    if (performance.now() - navigationAt < 345) return;
    navigationAt = performance.now();
  }
  switch (action) {
    case 'mute': preferences.muted = !preferences.muted; applyAudio(); save(audioKey, preferences); break;
    case 'fullscreen': fullscreen(); break;
    case 'settings':
      panel('Настройки громкости', `<label class="volume">Фоновая музыка <output id="music-value">${preferences.music}%</output><input type="range" min="0" max="100" value="${preferences.music}" data-volume="music"></label>
        <label class="volume">Аудиозадания и таймер <output id="clips-value">${preferences.clips}%</output><input type="range" min="0" max="100" value="${preferences.clips}" data-volume="clips"></label>
        <p>Пробел — таймер. Стрелки — задания. M — звук. F — полный экран.</p>${navigation(primary('Готово', 'close'))}`);
      break;
    case 'materials':
      panel('Печатные материалы', navigation(button('Командный бланк', 'sheet'), button('Ключ учителя', 'key'), button('Купоны «Антидомашка»', 'coupons'), button('Закрыть', 'close')));
      break;
    case 'sheet': case 'coupons': printDocument(action); break;
    case 'roles': if (secret) printDocument(action); break;
    case 'key':
      confirmAction('Показать ключ учителя?', 'В окне печати будут видны все правильные ответы. Убедитесь, что класс не видит экран.', 'Открыть ключ', () => printDocument('key'));
      break;
    case 'close': closePanel(); break;
    case 'confirm': {
      const confirmed = dialogAction;
      closePanel();
      confirmed?.();
      break;
    }
    case 'new':
      confirmAction('Начать новую игру?', 'Названия команд, ответы проверки и текущий прогресс будут сброшены.', 'Сбросить игру', () => {
        resume = null; game = fresh(); draft = ['', '', '', '']; thawedNow = false;
        save(storageKey, null); route('lobby');
      });
      break;
    case 'resume': resumeGame(); break;
    case 'first': route('intro', { round: 0 }); break;
    case 'round-start': task(0); break;
    case 'timer': toggleTimer(); break;
    case 'hide-start':
      game.hidden = true; $('film-prompt').textContent = 'Описание скрыто'; startTimer(); break;
    case 'toggle':
      game.hidden = !game.hidden;
      $('film-prompt').textContent = game.hidden ? 'Описание скрыто' : entry().prompt;
      checkpoint(); refreshTask(); break;
    case 'next': nextTask(); break;
    case 'back': goBack(); break;
    case 'retry-audio': if (clipMode === 'error' && !game.timer) playClip(entry()); break;
    case 'secret':
      confirmAction('Вы отключили дублирование?', 'Убедитесь, что класс не видит экран. Пригласите четырёх показывающих участников.', 'Показать участникам', () => {
        if (game.scene !== 'task' || game.round !== 3 || game.timer) return;
        secret = true; render(); stage.querySelector('[data-act="conceal"]').focus();
      });
      break;
    case 'conceal':
      secret = false; render(); stage.focus({ preventScroll: true }); break;
    case 'early':
      confirmAction('Закончить показ досрочно?', 'Все команды смогут получить по одному баллу за свою роль.', 'Завершить раунд', () => {
        game.shown = 1;
        finishRound();
      });
      break;
    case 'after-reward':
      if (game.round === 3) route('frozen');
      else route('intro', { round: game.round + 1, index: 0 });
      break;
    case 'thaw': thawedNow = true; route('thawed'); break;
    case 'check': thawedNow = false; route('review', { review: 0 }); break;
    case 'review-next':
      if (game.review + 1 === reviewPages().length) route('scores');
      else route('review', { review: game.review + 1 });
      break;
    case 'review-audio': playClip(rounds[1].items[Number(target.dataset.item)]); break;
    case 'tie-answer': tieAnswer = true; render(); break;
    case 'edit-scores': route('scores', { tie: 0, contenders: [], winners: [] }); break;
  }
}
document.addEventListener('pointerdown', unlockAudio, { once: true });
document.addEventListener('click', event => {
  const target = event.target.closest('button[data-act]');
  if (!target || target.disabled) return;
  unlockAudio();
  handle(target.dataset.act, target);
});
document.addEventListener('input', event => {
  const input = event.target;
  const volume = input.dataset.volume;
  if (volume) {
    preferences[volume] = Number(input.value);
    $(volume + '-value').textContent = input.value + '%';
    applyAudio();
    save(audioKey, preferences);
  }
  if (input.form?.id === 'teams-form') draft[Number(input.name.slice(4))] = input.value;
  if (input.form?.id === 'scores-form') {
    game.scores[Number(input.name.slice(5))] = input.value;
    checkpoint();
  }
  if (input.form?.id === 'tie-form') {
    const i = Number(input.dataset.team);
    if (input.type === 'checkbox') {
      if (input.checked) tieMarks.add(i); else tieMarks.delete(i);
    } else tieDraft[i] = input.value;
  }
});
document.addEventListener('submit', event => {
  event.preventDefault();
  unlockAudio();
  const data = new FormData(event.target);
  if (event.target.id === 'teams-form') {
    const teams = Array.from({ length: 4 }, (_, i) => data.get('team' + i).trim());
    if (teams.some(name => !name)) {
      panel('Укажите названия команд', '<p>Заполните все четыре поля.</p>' + navigation(primary('Вернуться', 'close')));
      return;
    }
    const start = () => { resume = null; game = fresh(); route('story', { teams }); };
    if (resume?.scene) confirmAction('Начать игру заново?', 'Сохранённая игра будет заменена.', 'Начать игру', start);
    else start();
  }
  if (event.target.id === 'scores-form') {
    const values = Array.from({ length: 4 }, (_, i) => data.get('score' + i));
    if (values.some(value => !/^\d+$/.test(value) || Number(value) > maxScore())) {
      panel('Проверьте баллы', `<p>Введите целые числа от 0 до ${maxScore()}.</p>` + navigation(primary('Исправить', 'close')));
      return;
    }
    const scores = values.map(Number);
    const contenders = scores.flatMap((score, i) => score === Math.max(...scores) ? [i] : []);
    if (contenders.length === 1) route('podium', { scores, winners: contenders });
    else route('tie', { scores, contenders, winners: [], tie: 0 });
  }
  if (event.target.id === 'tie-form') {
    let winners = game.contenders.filter(i => data.has('tie' + i));
    if (game.tie === 2) {
      const answers = game.contenders.filter(i => /^\d+$/.test(data.get('tie' + i)));
      const distance = i => Math.abs(Number(data.get('tie' + i)) - 86400);
      winners = answers.filter(i => distance(i) === Math.min(...answers.map(distance)));
    }
    if (!winners.length) winners = game.contenders;
    if (winners.length === 1 || game.tie === 2) route('podium', { winners });
    else route('tie', { contenders: winners, tie: game.tie + 1 });
  }
});
document.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || dialog.open || event.target.closest('input, textarea, select, [contenteditable]')) return;
  const key = event.key.toLowerCase();
  const action = { arrowright: 'next', arrowleft: 'back', ' ': 'timer', m: 'mute', ь: 'mute', f: 'fullscreen', а: 'fullscreen' }[key];
  if (!action || key === ' ' && event.target.closest('button') || key.startsWith('arrow') && game.scene !== 'task') return;
  event.preventDefault();
  unlockAudio();
  handle(action);
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
  $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Выйти из полноэкранного режима' : 'Полноэкранный режим');
});
window.addEventListener('pagehide', checkpoint);
$('weather').innerHTML = Array.from({ length: 35 }, (_, i) =>
    `<i style="--x:${i * 43 % 100}%;--y:${i * 67 % 100}%;--s:${2 + i % 4}px;--d:${5 + i % 11}s;--delay:-${i % 9}s"></i>`).join('');
applyAudio();
render();
