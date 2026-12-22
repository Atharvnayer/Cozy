const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const sceneCopy = {
  cottage: ['A WARM LITTLE HIDEAWAY', 'The cottage', 'A quiet afternoon, just for you', 'A quiet afternoon, just for you'],
  garden: ['JUST OUTSIDE YOUR DOOR', 'The garden', 'The garden is waking up', 'The garden is waking up'],
  lake: ['WHERE THE WATER IS STILL', 'The little lake', 'A little time beside the water', 'The water holds the sky'],
  forest: ['A PATH THROUGH THE PINES', 'The forest path', 'The woods are full of small things', 'The trees keep their own gentle time']
};
const state = {
  scene: 'cottage', weather: 'rain', decor: 0, journal: [],
  comfort: { warm: 'ready', garden: 'growing', cat: 'napping' },
  discoveries: new Set(), audio: null, audioNodes: {}, soundLevels: { rain: .35, fire: .25, music: .15 }, audioEnabled: false,
  muted: false, levelsBeforeMute: null
};
const sceneButtons = $$('.place-button[data-scene]');
const activityActions = $('#activity-actions');
let toastTimeout;
let weatherIndex = 0;

const themeToggle = $('#theme-toggle');
function setDarkMode(enabled) {
  document.body.classList.toggle('dark-mode', enabled);
  themeToggle.setAttribute('aria-pressed', String(enabled));
  themeToggle.setAttribute('aria-label', enabled ? 'Switch to light mode' : 'Switch to dark mode');
  $('.theme-icon', themeToggle).textContent = enabled ? '☼' : '☾';
  $('.theme-label', themeToggle).textContent = enabled ? 'Day' : 'Night';
  $('meta[name="theme-color"]').setAttribute('content', enabled ? '#242c29' : '#f4efe5');
}
setDarkMode(localStorage.getItem('little-place-theme') === 'dark');
themeToggle.addEventListener('click', () => {
  const enabled = !document.body.classList.contains('dark-mode');
  setDarkMode(enabled);
  localStorage.setItem('little-place-theme', enabled ? 'dark' : 'light');
});

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2600);
}
function addJournal(message) {
  state.journal.unshift({ message, time: new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date()) });
  renderJournal();
}
function renderJournal() {
  const target = $('#journal-entries');
  target.replaceChildren();
  if (!state.journal.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-journal';
    empty.append('Your page is still blank.', document.createElement('br'), "That's a lovely place to begin. ");
    const star = document.createElement('span'); star.textContent = '✦'; empty.append(star);
    target.append(empty); return;
  }
  state.journal.forEach(({ message, time }) => {
    const entry = document.createElement('div'); entry.className = 'journal-entry';
    const stamp = document.createElement('time'); stamp.textContent = `A LITTLE MOMENT · ${time}`;
    entry.append(stamp, document.createTextNode(message)); target.append(entry);
  });
}
function setScene(name) {
  if (!sceneCopy[name]) return;
  state.scene = name;
  $$('.scene-art').forEach(el => { el.hidden = !el.classList.contains(`${name}-scene`); });
  sceneButtons.forEach(button => button.classList.toggle('active', button.dataset.scene === name));
  const [eyebrow, title, hint] = sceneCopy[name];
  $('#scene-eyebrow').textContent = eyebrow; $('#scene-title').textContent = title;
  $$('.scene-hint').forEach(el => { if (!el.closest('[hidden]')) el.innerHTML = `${hint} <span>${name === 'garden' ? '✿' : name === 'lake' ? '≈' : name === 'forest' ? '✧' : '✦'}</span>`; });
  $('#activity-actions').dataset.scene = name;
  applyWeather();
  if (name !== 'cottage') showToast(name === 'garden' ? 'The air smells like green things.' : name === 'lake' ? 'The water is taking its time.' : 'The path is soft beneath your feet.');
}
sceneButtons.forEach(button => button.addEventListener('click', () => setScene(button.dataset.scene)));

const dialogData = {
  tea: { icon: '☕', kicker: 'A SMALL RITUAL', title: 'Make something warm', copy: 'The kettle is beginning to sing. What sounds nice?', options: ['Chamomile tea', 'Honey & ginger', 'A little coffee'], responses: ['A little chamomile, steeping slowly. The room smells like a deep breath.', 'Honey, ginger, and a warm mug between your hands. Just right.', 'Rich coffee, a small splash of milk, and nowhere else to be.'], journal: 'You made yourself something warm and took a moment to enjoy it.' },
  read: { icon: '▤', kicker: 'A QUIET CHAPTER', title: 'Settle in with a book', copy: 'The fire is low and the armchair is soft. Which kind of story?', options: ['A familiar favourite', 'A story of faraway places', 'A book of little poems'], responses: ['You find your favourite page. It feels like visiting an old friend.', 'For a little while, you wander somewhere new without leaving your chair.', 'A few quiet lines, and the whole afternoon seems to soften.'], journal: 'You spent a little while with a good book beside the fire.' },
  garden: { icon: '❀', kicker: 'GROW AT YOUR OWN PACE', title: 'Tend to something green', copy: 'The plants are happy to see you. What would you like to do?', options: ['Water the flower pots', 'Tuck in a new seed', 'Just say hello'], responses: ['A slow pour of water. The leaves catch the light and look a little brighter.', 'A tiny seed tucked into the earth. It can take all the time it needs.', 'You pause among the leaves. Sometimes company is enough.'], journal: 'You spent a little time caring for the garden. New things can grow slowly.' },
  cook: { icon: '♨', kicker: 'SOMETHING SIMPLE & GOOD', title: 'Make a little comfort food', copy: 'There are good things in the kitchen. What sounds lovely?', options: ['A pot of garden soup', 'Warm cinnamon toast', 'A bowl of berry porridge'], responses: ['Carrots, herbs, and a little patience. The whole cottage smells wonderful.', 'Buttered toast with cinnamon sugar, warm from the pan. A small perfect thing.', 'Oats and berries, soft and sweet. You save the last spoonful to savour.'], journal: 'You made something simple and nourishing in the cottage kitchen.' },
  birds: { icon: '♫', kicker: 'A GIFT FOR YOUR NEIGHBOURS', title: 'Leave a little something', copy: 'The birds have been visiting the garden fence. What shall we leave?', options: ['A handful of sunflower seeds', 'A few oat flakes', 'Sit quietly and listen'], responses: ['A few seeds on the sill. A curious robin arrives before you go.', 'The sparrows find the oats. Their little chatter fills the garden.', 'You sit still. A blackbird sings a small song just for the morning.'], journal: 'You shared a quiet moment with the birds. A robin stopped by to say hello.' },
  walk: { icon: '↟', kicker: 'NO DESTINATION NEEDED', title: 'Take a slow little walk', copy: 'The path can take you wherever it likes. Which way feels good?', options: ['Wander through the woods', 'Follow the lake shore', 'Stay here a little longer'], responses: ['Pine needles hush your footsteps. Sunlight finds a way through the branches.', 'The lake holds the clouds perfectly still. You walk until you feel like turning back.', 'There is no need to go anywhere. The view from here is enough.'], journal: 'You took a slow walk with nowhere in particular to be.' },
  fireplace: { icon: '♨', kicker: 'A LITTLE WARMTH', title: 'Tend the fire', copy: 'A log settles into the embers. The room glows a little brighter.', options: ['Add a log', 'Sit and watch the flames'], responses: ['The fire catches gently. Golden light dances across the room.', 'You watch the flames shift and curl. For a moment, there is only warmth.'], journal: 'You sat by the fire and watched the light move across the room.' },
  cat: { icon: '♡', kicker: 'MISO SAYS HELLO', title: 'A soft little purr', copy: 'Miso has been napping in the warm patch of light. They blink up at you.', options: ['Give a gentle scratch', 'Let Miso nap beside you', 'Offer a tiny treat'], responses: ['Miso leans into your hand. The purr starts up like a tiny engine.', 'Miso tucks their nose under a paw. The room is very peaceful.', 'A happy tail flick, a little crunch, and a very satisfied cat.'], journal: 'Miso came over for a gentle cuddle and a very quiet purr.' },
  lake: { icon: '≈', kicker: 'A MOMENT BY THE WATER', title: 'Listen to the lake', copy: 'A breeze draws a few small circles across the water.', options: ['Sit on the little dock', 'Watch the clouds drift', 'Look for a small surprise'], responses: ['The dock creaks softly. A fish makes one silver ring in the water.', 'Clouds travel slowly above the far hills. You follow one until it disappears.', 'A smooth stone with a tiny heart shape rests by your feet. A little lake treasure.'], journal: 'You sat by the lake and found a heart-shaped stone near the shore.' },
  surprise: { icon: '✧', kicker: 'A FOREST SECRET', title: 'Something tucked away', copy: 'Beneath the fern, a tiny cluster of mushrooms is glowing in the dappled light.', options: ['Look a little closer', 'Leave them just as they are'], responses: ['A tiny snail is resting beneath a mushroom cap. You smile and let it be.', 'The little patch stays undisturbed, a small secret for another quiet walk.'], journal: 'You found a tiny snail resting beneath the fern mushrooms.' },
  plant: { icon: '❀', kicker: 'A LITTLE GREEN THING', title: 'Visit the cottage plants', copy: 'The leaves are reaching toward the soft window light. Would you like to care for them?', options: ['Water the leaves gently', 'Turn the pots toward the sun', 'Just admire the green'], responses: ['A small splash of water lands on the soil. The leaves seem to settle with a sigh.', 'You turn each pot so the light can find every leaf. Slow, easy, and lovely.', 'You pause by the leaves and notice a new bit of green unfurling.'], journal: 'You took a quiet moment to care for the cottage plants.' }
};
let activeDialog = null;
function openActivity(kind) {
  const data = dialogData[kind] || dialogData.tea;
  activeDialog = kind;
  $('#dialog-icon').textContent = data.icon; $('#dialog-kicker').textContent = data.kicker;
  $('#dialog-title').textContent = data.title; $('#dialog-copy').textContent = data.copy;
  $('#dialog-response').textContent = '';
  const options = $('#dialog-options'); options.replaceChildren();
  data.options.forEach((label, index) => {
    const button = document.createElement('button'); button.textContent = label;
    button.addEventListener('click', () => completeActivity(kind, index)); options.append(button);
  });
  $('#dialog-backdrop').hidden = false;
  $('#dialog-close').focus();
}
function completeActivity(kind, choice) {
  const data = dialogData[kind];
  $('#dialog-response').textContent = data.responses[choice];
  if (data.journal) addJournal(data.journal);
  if (kind === 'tea') { state.comfort.warm = 'steeping'; $('#warm-count').textContent = 'steeping'; }
  if (kind === 'garden') { state.comfort.garden = choice === 1 ? 'a new seed' : 'watered'; $('#garden-count').textContent = state.comfort.garden; }
  if (kind === 'cat') { state.comfort.cat = choice === 0 ? 'purring' : choice === 1 ? 'resting' : 'content'; $('#cat-count').textContent = state.comfort.cat; }
  if (kind === 'plant') { state.comfort.garden = 'watered'; $('#garden-count').textContent = 'watered'; }
  const unique = `${kind}-${choice}`;
  if (!state.discoveries.has(unique)) { state.discoveries.add(unique); }
  if (kind === 'surprise' || (kind === 'lake' && choice === 2)) $('#welcome-copy').textContent = 'You found a little wonder by simply looking closer.';
  if (kind === 'birds' && state.scene === 'cottage') $('#welcome-copy').textContent = 'Someone small and feathered is glad you are here.';
}
activityActions.addEventListener('click', event => {
  const button = event.target.closest('[data-action]'); if (!button) return;
  const action = button.dataset.action;
  if (action === 'walk') setScene(state.scene === 'cottage' ? 'forest' : state.scene === 'forest' ? 'lake' : 'garden');
  openActivity(action === 'read' ? 'read' : action);
});
$$('[data-thing]').forEach(el => {
  const activate = () => openActivity(el.dataset.thing);
  el.addEventListener('click', activate);
  if (el.getAttribute('role') === 'button') el.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); } });
});
$('#dialog-close').addEventListener('click', () => { $('#dialog-backdrop').hidden = true; });
$('#dialog-backdrop').addEventListener('click', event => { if (event.target === event.currentTarget) event.currentTarget.hidden = true; });
document.addEventListener('keydown', event => { if (event.key === 'Escape') { $('#dialog-backdrop').hidden = true; $('#sound-popover').hidden = true; $('#journal-drawer').hidden = true; } });

const weatherModes = [
  { key: 'rain', label: 'Soft rain', icon: '☔', time: 'A slow Sunday · 4:18 pm' },
  { key: 'sun', label: 'Gentle sunshine', icon: '☼', time: 'A slow Sunday · 3:42 pm' },
  { key: 'dusk', label: 'Apricot dusk', icon: '☾', time: 'A slow Sunday · 6:24 pm' }
];
function applyWeather() {
  const weather = weatherModes[weatherIndex]; state.weather = weather.key;
  $('#weather-label').textContent = weather.label; $('#weather-icon').textContent = weather.icon; $('#day-label').textContent = weather.time;
  const art = $('#art-frame'); art.classList.toggle('is-raining', weather.key === 'rain'); art.classList.toggle('is-sunny', weather.key === 'sun'); art.classList.toggle('is-dusk', weather.key === 'dusk');
  $('#window-rain').style.opacity = weather.key === 'rain' ? '.52' : '0';
  $('#window-rain').style.animationPlayState = weather.key === 'rain' ? 'running' : 'paused';
  $('#weather-change').textContent = weather.key === 'rain' ? '☼' : weather.key === 'sun' ? '☾' : '☔';
  updateSound();
}
$('#weather-change').addEventListener('click', () => {
  weatherIndex = (weatherIndex + 1) % weatherModes.length; applyWeather();
  showToast(weatherModes[weatherIndex].key === 'rain' ? 'A soft rain has found its way home.' : weatherModes[weatherIndex].key === 'sun' ? 'The clouds have parted for a while.' : 'The evening has turned the sky to peach.');
});
$('#decor-toggle').addEventListener('click', () => {
  state.decor = (state.decor + 1) % 3;
  const looks = [['#f0dec7','#9c7355','#b88962'],['#e9d8d1','#8d665a','#a67760'],['#e4dfc8','#8a7952','#a79364']][state.decor];
  const room = $('#cottage-scene'); room.style.setProperty('--wall-color', looks[0]); room.style.setProperty('--wood-color', looks[1]);
  room.querySelector('.room-wall').style.background = `linear-gradient(90deg,${looks[0]},${looks[0]} 62%,${looks[0]})`;
  room.querySelector('.mantel').style.background = `linear-gradient(#b88962,${looks[2]})`;
  showToast(['Your cottage feels a little more like you.','A soft rose tint warms the room.','A quiet sage daydream for the walls.'][state.decor]);
});

let breathTimer = null;
let breathCustomStartTimer = null;
let breathCycle = 0;
let breathTarget = 5;
let selectedBreaths = 5;
const breathPhases = [
  { name: 'Inhale', className: 'phase-inhale', seconds: 4 },
  { name: 'Hold', className: 'phase-hold', seconds: 5 },
  { name: 'Exhale', className: 'phase-exhale', seconds: 6 }
];

function updateBreathStartLabel() {
  $('#breathe-button').innerHTML = `Begin ${selectedBreaths} ${selectedBreaths === 1 ? 'breath' : 'breaths'} <span>→</span>`;
}
function setBreathPhase(phase) {
  const orb = $('#breath-orb');
  orb.classList.remove('phase-inhale', 'phase-hold', 'phase-exhale');
  orb.style.transitionDuration = `${phase.seconds}s`;
  orb.classList.add(phase.className);
  $('#breath-phase').textContent = phase.name;
  $('#breath-count').textContent = `Breath ${breathCycle} of ${breathTarget} · ${phase.name.toLowerCase()} for ${phase.seconds} seconds`;
}
function finishBreathing(completed = false) {
  clearTimeout(breathTimer);
  clearTimeout(breathCustomStartTimer);
  breathTimer = null;
  breathCustomStartTimer = null;
  $('.breath-card').classList.remove('breathing');
  $('#breath-orb').classList.remove('phase-inhale', 'phase-hold', 'phase-exhale');
  $('#breath-orb').style.transitionDuration = '.8s';
  $('#breath-phase').textContent = completed ? 'Lovely' : 'Ready';
  $('#breath-title').textContent = completed ? 'You made a little space' : 'A little breathing space';
  $('#breath-instruction').textContent = completed
    ? `You completed ${breathTarget} gentle ${breathTarget === 1 ? 'breath' : 'breaths'}. Take your time.`
    : 'Inhale as the circle grows · hold 5 seconds · exhale as it softens.';
  $('#breath-count').textContent = completed ? 'A moment just for you' : 'Choose how many breaths';
  $('#breathe-button').innerHTML = completed
    ? 'Breathe again <span>♡</span>'
    : `Begin ${selectedBreaths} ${selectedBreaths === 1 ? 'breath' : 'breaths'} <span>→</span>`;
  $$('.breath-choice, #breath-custom-count').forEach(control => { control.disabled = false; });
  if (completed) addJournal('You gave yourself a small quiet moment to breathe.');
}
function runBreathPhase(index = 0) {
  if (index >= breathPhases.length) {
    breathCycle += 1;
    if (breathCycle > breathTarget) { finishBreathing(true); return; }
    index = 0;
  }
  const phase = breathPhases[index];
  setBreathPhase(phase);
  breathTimer = setTimeout(() => runBreathPhase(index + 1), phase.seconds * 1000);
}

function startBreathing() {
  if (breathTimer !== null) return;
  clearTimeout(breathCustomStartTimer);
  breathCustomStartTimer = null;
  breathTarget = selectedBreaths;
  breathCycle = 1;
  $('.breath-card').classList.add('breathing');
  $('#breath-title').textContent = 'Follow the circle';
  $('#breath-instruction').textContent = 'Your meditation will guide each breath automatically: inhale 4 seconds · hold 5 seconds · exhale 6 seconds.';
  $('#breathe-button').innerHTML = 'Stop whenever you like <span>×</span>';
  $$('.breath-choice, #breath-custom-count').forEach(control => { control.disabled = true; });
  showToast('Your breathing meditation is beginning. Follow the circle gently.');
  runBreathPhase();
}

$$('.breath-choice').forEach(button => button.addEventListener('click', () => {
  selectedBreaths = Number(button.dataset.count);
  $$('.breath-choice').forEach(choice => {
    const selected = choice === button;
    choice.classList.toggle('selected', selected);
    choice.setAttribute('aria-pressed', String(selected));
  });
  $('#breath-custom-count').value = '';
  startBreathing();
}));
$('#breath-custom-count').addEventListener('input', event => {
  const value = Number(event.currentTarget.value);
  clearTimeout(breathCustomStartTimer);
  breathCustomStartTimer = null;
  if (!Number.isInteger(value) || value < 1 || value > 20) return;
  selectedBreaths = value;
  $$('.breath-choice').forEach(choice => {
    choice.classList.remove('selected');
    choice.setAttribute('aria-pressed', 'false');
  });
  updateBreathStartLabel();
  $('#breath-count').textContent = `Your ${value}-breath meditation will begin automatically.`;
  breathCustomStartTimer = setTimeout(startBreathing, 900);
});
$('#breathe-button').addEventListener('click', () => {
  if (breathTimer !== null) { finishBreathing(false); return; }
  startBreathing();
});

function openJournal() { $('#journal-drawer').hidden = false; $('#journal-close').focus(); }
$('#journal-toggle').addEventListener('click', openJournal); $('#journal-open').addEventListener('click', openJournal);
$('#journal-close').addEventListener('click', () => { $('#journal-drawer').hidden = true; });
$('#sound-toggle').addEventListener('click', () => { $('#sound-popover').hidden = !$('#sound-popover').hidden; });
$('#sound-close').addEventListener('click', () => { $('#sound-popover').hidden = true; });

function makeNoiseBuffer(ctx, seconds = 3) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (0.65 + Math.random() * .35);
  return buffer;
}
function enableAudio() {
  if (state.audio) { state.audio.resume(); state.audioEnabled = true; state.muted = false; updateSound(); $('#sound-foot span').textContent = 'A soft soundtrack is playing.'; $('#audio-enable').textContent = 'Sounds are on'; return; }
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) { $('#sound-foot span').textContent = 'Audio is not available in this browser.'; return; }
  const ctx = new AudioContext(); state.audio = ctx; state.audioEnabled = true;
  const master = ctx.createGain(); master.gain.value = .55; master.connect(ctx.destination);
  const noise = makeNoiseBuffer(ctx);
  const rainSource = ctx.createBufferSource(); rainSource.buffer = noise; rainSource.loop = true;
  const rainFilter = ctx.createBiquadFilter(); rainFilter.type = 'lowpass'; rainFilter.frequency.value = 950;
  const rainGain = ctx.createGain(); rainSource.connect(rainFilter).connect(rainGain).connect(master); rainSource.start();
  const fireSource = ctx.createBufferSource(); fireSource.buffer = noise; fireSource.loop = true;
  const fireFilter = ctx.createBiquadFilter(); fireFilter.type = 'lowpass'; fireFilter.frequency.value = 340;
  const fireGain = ctx.createGain(); fireSource.connect(fireFilter).connect(fireGain).connect(master); fireSource.start();
  const musicGain = ctx.createGain(); musicGain.gain.value = 1; musicGain.connect(master);
  state.audioNodes = { master, rainGain, fireGain, musicGain, musicOscillators: [], fireFilter, rainFilter };
  // A slow, original, bell-soft pentatonic lullaby, generated locally in the browser.
  const notes = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 392, 261.63, 329.63, 392, 523.25];
  let noteIndex = 0;
  const playNote = () => {
    if (!state.audio || !state.audioEnabled) return;
    const now = ctx.currentTime; const frequency = notes[noteIndex++ % notes.length];
    [1, 2].forEach((multiplier, index) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = index ? 'sine' : 'triangle'; osc.frequency.value = frequency * multiplier;
      gain.gain.setValueAtTime(index ? .035 : .06, now); gain.gain.exponentialRampToValueAtTime(.0001, now + 2.4);
      osc.connect(gain).connect(musicGain); osc.start(now); osc.stop(now + 2.5);
    });
  };
  playNote(); state.audioNodes.musicTimer = window.setInterval(playNote, 2300);
  state.audioNodes.master = master;
  updateSound(); $('#sound-foot span').textContent = 'A soft soundtrack is playing.'; $('#audio-enable').textContent = 'Sounds are on';
}
function updateSound() {
  if (!state.audio) return;
  const now = state.audio.currentTime;
  const rain = state.muted ? 0 : state.soundLevels.rain * (state.weather === 'rain' ? 1 : .16);
  const fire = state.muted ? 0 : state.soundLevels.fire;
  const music = state.muted ? 0 : state.soundLevels.music;
  state.audioNodes.rainGain.gain.setTargetAtTime(rain * .105, now, .35);
  state.audioNodes.fireGain.gain.setTargetAtTime(fire * .12, now, .35);
  state.audioNodes.musicGain.gain.setTargetAtTime(music * .23, now, .35);
}
$('#audio-enable').addEventListener('click', () => {
  if (!state.audioEnabled) enableAudio();
  else if (state.audio) {
    state.audio.resume();
    state.muted = false;
    state.soundLevels = state.levelsBeforeMute ? { ...state.levelsBeforeMute } : state.soundLevels;
    state.levelsBeforeMute = null;
    $$('.sound-popover input').forEach(input => { input.value = Math.round(state.soundLevels[input.dataset.sound] * 100); });
    $('#mute-all').textContent = 'Mute all';
    $('#mute-all').setAttribute('aria-pressed', 'false');
    $('#sound-foot span').textContent = 'A soft soundtrack is playing.';
    $('#audio-enable').textContent = 'Sounds are on';
    updateSound();
  }
});
$('#mute-all').addEventListener('click', () => {
  if (!state.muted) {
    state.levelsBeforeMute = { ...state.soundLevels };
    state.muted = true;
  } else {
    state.soundLevels = state.levelsBeforeMute ? { ...state.levelsBeforeMute } : state.soundLevels;
    state.levelsBeforeMute = null;
    state.muted = false;
  }
  $$('.sound-popover input').forEach(input => { input.value = state.muted ? 0 : Math.round(state.soundLevels[input.dataset.sound] * 100); });
  if (state.muted) {
    $('#mute-all').textContent = 'Unmute';
    $('#mute-all').setAttribute('aria-pressed', 'true');
    $('#sound-foot span').textContent = 'Everything is muted.';
  } else {
    $('#mute-all').textContent = 'Mute all';
    $('#mute-all').setAttribute('aria-pressed', 'false');
    $('#sound-foot span').textContent = state.audioEnabled ? 'A soft soundtrack is playing.' : 'Sound is off until you invite it in.';
  }
  updateSound();
});
$$('.sound-popover input').forEach(input => input.addEventListener('input', () => {
  state.soundLevels[input.dataset.sound] = Number(input.value) / 100;
  if (Number(input.value) > 0 && state.muted) {
    state.muted = false;
    state.levelsBeforeMute = null;
    $('#mute-all').textContent = 'Mute all';
    $('#mute-all').setAttribute('aria-pressed', 'false');
  }
  if (!state.audio && Number(input.value) > 0) $('#sound-foot span').textContent = 'Choose “Turn sounds on” to listen.';
  updateSound();
}));

// A rain overlay softens the outdoors; sun and dusk gently shift the colour palette.
const weatherStyle = document.createElement('style');
weatherStyle.textContent = `
.art-frame.is-raining .outdoor-scene:not([hidden])::after{content:'';position:absolute;inset:0;pointer-events:none;background-image:repeating-linear-gradient(105deg,transparent 0 23px,#f7f5e878 24px,#f7f5e878 25px,transparent 26px 49px);background-size:61px 130px;animation:rainfall .95s linear infinite;opacity:.34}
.art-frame.is-sunny .window-sky{filter:saturate(1.2) brightness(1.12)}.art-frame.is-sunny .room-wall{background:linear-gradient(90deg,#f3e3c9,#f4e3c9 62%,#e4c9a5)!important}.art-frame.is-dusk .window-sky{filter:sepia(.38) hue-rotate(330deg) saturate(1.25) brightness(.88)}.art-frame.is-dusk .room-wall{background:linear-gradient(90deg,#e7d2c2,#e7d2c2 62%,#d1ae9b)!important}.art-frame.is-dusk .fireplace .fire-opening{box-shadow:0 0 30px #f0a94b4a}
`;
document.head.append(weatherStyle);
applyWeather(); renderJournal();
