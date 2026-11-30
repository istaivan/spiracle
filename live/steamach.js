(function (w) {
  var STEAM_ACHS = [
    { id: 'FIRST_EXODUS', name: 'First Exodus', desc: 'Begin the tracheal exodus.' },
    { id: 'FIRST_KILL', name: 'First Kill', desc: 'Fell an HMBT.' },
    { id: 'FIRST_WAVE', name: 'First Wave', desc: 'Clear a wave.' },
    { id: 'CHITIN_100', name: 'Chitin 100', desc: 'Hold 100 chitin.' },
    { id: 'CHITIN_1000', name: 'Chitin 1000', desc: 'Hold 1000 chitin.' },
    { id: 'HIGH_SCORE', name: 'High Score', desc: 'Place a score on the board.' },
    { id: 'MUSIC_OF_THE_TRACHEA', name: 'Music of the Trachea', desc: 'Shuffle the in-game beds.' },
    { id: 'ALLY_FORMED', name: 'Ally Formed', desc: 'Call an ally.' },
    { id: 'SECTOR_OPEN', name: 'Sector Open', desc: 'Open the strategic map.' },
    { id: 'RADAR', name: 'Radar', desc: 'Read the radar.' },
    { id: 'STAGE_TWO', name: 'Stage Two', desc: 'Reach stage two.' },
    { id: 'STAGE_THREE', name: 'Stage Three', desc: 'Reach stage three.' },
    { id: 'ELITE_FELLED', name: 'Elite Felled', desc: 'Fell an elite.' },
    { id: 'BOSS_FELLED', name: 'Boss Felled', desc: 'Fell a boss.' },
    { id: 'THREE_STARS', name: 'Three Stars', desc: 'Earn three mastery stars.' },
    { id: 'PICKUP', name: 'Pickup', desc: 'Take a pickup.' },
    { id: 'RADIO', name: 'Radio', desc: 'Hear a radio call.' },
    { id: 'THUMB_SPIRACLE', name: 'Thumb Spiracle', desc: 'Play with touch.' },
    { id: 'WIN_RUN', name: 'Win Run', desc: 'Win a run.' },
    { id: 'EGG', name: 'Egg', desc: 'Find an egg.' },
    { id: 'LAYOUT', name: 'Layout', desc: 'Fight a named layout.' },
    { id: 'SWARM', name: 'Swarm', desc: 'Survive a dense spawn.' },
    { id: 'PHEROMONE', name: 'Pheromone', desc: 'Open the pheromone scanner.' },
    { id: 'EXODUS_CLOSED', name: 'Exodus Closed', desc: 'Close the campaign.', hidden: true }
  ];
  var KEY = 'spi:steam-achs';
  var unlocked = new Set();
  try { unlocked = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) {}
  function fire(id) {
    if (unlocked.has(id)) return false;
    var def = STEAM_ACHS.find(function (a) { return a.id === id; });
    if (!def) return false;
    unlocked.add(id);
    try { localStorage.setItem(KEY, JSON.stringify(Array.from(unlocked))); } catch (e) {}
    var n = document.createElement('div');
    n.textContent = '★ ' + def.name + ' — ' + def.desc;
    Object.assign(n.style, { position:'fixed', top:'12px', left:'50%', transform:'translateX(-50%)',
      background:'#050b0b', color:'#00ffcc', border:'1px solid #ff4444', padding:'8px 12px',
      zIndex:'99999', fontFamily:'Share Tech Mono, monospace', fontSize:'13px' });
    document.body.appendChild(n);
    setTimeout(function () { n.remove(); }, 4500);
    return true;
  }
  function consider(ex) {
    ex = ex || {};
    if (ex.launch) fire('FIRST_EXODUS');
    if (ex.kill) fire('FIRST_KILL');
    if (ex.wave) fire('FIRST_WAVE');
    if ((ex.chitin|0) >= 100) fire('CHITIN_100');
    if ((ex.chitin|0) >= 1000) fire('CHITIN_1000');
    if (ex.score) fire('HIGH_SCORE');
    if (ex.shuffle) fire('MUSIC_OF_THE_TRACHEA');
    if (ex.ally) fire('ALLY_FORMED');
    if (ex.map) fire('SECTOR_OPEN');
    if (ex.radar) fire('RADAR');
    if ((ex.stage|0) >= 2) fire('STAGE_TWO');
    if ((ex.stage|0) >= 3) fire('STAGE_THREE');
    if (ex.elite) fire('ELITE_FELLED');
    if (ex.boss) fire('BOSS_FELLED');
    if ((ex.stars|0) >= 3) fire('THREE_STARS');
    if (ex.pickup) fire('PICKUP');
    if (ex.radio) fire('RADIO');
    if (ex.mobile) fire('THUMB_SPIRACLE');
    if (ex.win) fire('WIN_RUN');
    if (ex.egg) fire('EGG');
    if (ex.layout) fire('LAYOUT');
    if (ex.swarm) fire('SWARM');
    if (ex.pheromone) fire('PHEROMONE');
    if (ex.closed) fire('EXODUS_CLOSED');
  }
  w.spiSteam = { STEAM_ACHS: STEAM_ACHS, consider: consider, fire: fire };
  if (STEAM_ACHS.length !== 24) console.warn('[spi steam] expected 24');
})(window);
