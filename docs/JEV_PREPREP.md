# JEV PREPREP — spiracle

*2026-09-19 18:47 · 32 files, 16,304 lines under the web root · model claude-sonnet-5 · cap $5.00 a sweep · ZERO spent (this is analysis)*

A slice is one function, one bounded question, one JSON answer, one additive file with a deterministic
twin. Ranked by how decision-shaped the code is (branches, listed options, rolls). The PROMPT under each
is the form polyjev will put to Jev at sweep time; STATE and OPTIONS are filled from the running game then.

## The slices

### 1. `decide:ExodusCatalog.pickType` — score 10.0 · worst $0.0126

- **where:** `live/ExodusCatalog.js` line 1311, `pickType` · 3 branches, 0 listed options, 5 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~523 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js

export function pickType(regionId, wave, layoutId) {
  const pool = rosterFor(regionId);
  if (wave >= 8 && Math.random() < 0.35) {
    const start = Math.floor(pool.length * 0.55);
    return pool[start + Math.floor(Math.random() * (pool.length - start))];
  }
  if (layoutId === 'CHAMBER' && Math.random() < 0.25) {
    const heavies = pool.filter((t) => /BEETLE|GUARD|RAM|QUEEN|TITAN|HOST|COLOSS|EMPRESS/.test(t));
    if (heavies.length) return heavies[Math.floor(Math.random() * heavies.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
```

</details>

### 2. `decide:HmbtRoster.pickType` — score 10.0 · worst $0.0129

- **where:** `live/HmbtRoster.js` line 90, `pickType` · 4 branches, 0 listed options, 5 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~590 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js

export function pickType(regionId, wave, layoutId) {
  if (typeof catalogPick === 'function') {
    try { return catalogPick(regionId, wave, layoutId); } catch (e) {}
  }
  const pool = REGION_ROSTERS[regionId] || REGION_ROSTERS.OVERWORLD_CITY;
  // late-wave bias toward last third of pool (heavier taxa)
  if (wave >= 8 && Math.random() < 0.35) {
    const start = Math.floor(pool.length * 0.55);
    return pool[start + Math.floor(Math.random() * (pool.length - start))];
  }
  if (layoutId === 'CHAMBER' && Math.random() < 0.25) {
    const heavies = pool.filter((t) => /BEETLE|GUARD|RAM|QUEEN|TITAN|HOST/.test(t));
    if (heavies.length) return heavies[Math.floor(Math.random() * heavies.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
```

</details>

### 3. `decide:HmbtRoster.pickFormation` — score 9.05 · worst $0.0138

- **where:** `live/HmbtRoster.js` line 119, `pickFormation` · 13 branches, 0 listed options, 1 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~756 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js

export function pickFormation(wave, layoutId) {
  const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
  const layoutCode = (LAYOUTS && LAYOUTS[layoutId] && LAYOUTS[layoutId].code) || 0;
  if (poly && typeof poly.maxForm === 'function' && poly.maxForm(wave >>> 0) === 0) return null;
  if (wave < 3) return null;
  const roll = Math.random();
  let name = null;
  // The verb the layout answers to gets first refusal on the roll.
  const preferred = (poly && typeof poly.preferredForm === 'function')
    ? FORM_NAME[poly.preferredForm(wave >>> 0, layoutCode) | 0]
    : null;
  if (preferred && roll < 0.4) name = preferred;
  else if (roll < 0.55) name = 'WEDGE';
  else if (roll < 0.70) name = 'TRIAD';
  else if (roll < 0.85) name = 'PAIR';
  if (!name) return null;
  if (poly && typeof poly.formationOk === 'function') {
    const ok = poly.formationOk(wave >>> 0, layoutCode, FORM_CODE[name] || 0);
    if (!ok) {
      const verb = (typeof poly.conplanVerb === 'function') ? poly.conplanVerb(layoutCode) : null;
      _lastRefusal = {
        form: name,
        layout: layoutId,
        verb: verb ? verb.name : 'DEPLOY WIDE',
        hint: verb ? verb.hint : '',
      };
      return null;
    }
  }
  _lastRefusal = null;
  return name;
}
```

</details>

### 4. `decide:polyglot.pickMod` — score 3.2 · worst $0.0119

- **where:** `live/polyglot.js` line 14, `pickMod` · 2 branches, 0 listed options, 0 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~375 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js

function pickMod(...names) {
  const m = modules();
  if (!m) return null;
  for (const n of names) if (m[n]) return m[n];
  return null;
}
```

</details>

### 5. `decide:RadioManager.isEarlyCampaign` — score 2.85 · worst $0.0120

- **where:** `live/RadioManager.js` line 289, `isEarlyCampaign` · 1 branches, 0 listed options, 0 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~399 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js
    isEarlyCampaign() {
        const battle = this.game && this.game.battle;
        const done = (battle && battle.completedObjectives) ? battle.completedObjectives.length : 0;
        return done < 7;
    }
```

</details>

### 6. `decide:main.showStrategicHub` — score 2.5 · worst $0.0122

- **where:** `live/main.js` line 724, `showStrategicHub` · 0 branches, 0 listed options, 0 rolls
- **why Jev:** the code decides for a non-player and a policy could weigh more than it does
- **the ask:** Given this state, which of the listed options should this actor take, and why in one sentence?
- **answer shape:** `{"choice": "<one of the option ids>", "confidence": 0.0, "reason": "<one sentence>"}`
- **prompt:** ~434 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js

    showStrategicHub(currentChitin) {
        this.chitin += currentChitin;
        this.wave++;
        this.battle.isPaused = true;
        this.strategicHub.show(this.chitin);
        document.getElementById('ui-container').style.display = 'none'; // Hide all HUD in hub
        audio.stopAmbient();
    }
```

</details>

### 7. `speak:World.addNarrativeLogDetail` — score 1.85 · worst $0.0139

- **where:** `live/World.js` line 568, `addNarrativeLogDetail` · 1 branches, 0 listed options, 0 rolls
- **why Jev:** the code puts words in a mouth; Jev could choose among the house's own lines by situation
- **the ask:** From this house's own line table, pick the line that fits this situation, or say none fits.
- **answer shape:** `{"lineId": "<id or none>", "reason": "<one sentence>"}`
- **prompt:** ~772 tokens in, 400 out max

<details><summary>the code as Jev would see it</summary>

```js

    addNarrativeLogDetail(group, region, wx, wz, seed) {
        const log = FAILURE_LOGS[seed % FAILURE_LOGS.length];
        const tex = this.textures.mech;
        const geo = new THREE.BoxGeometry(12, 6, 12);
        const mat = new THREE.MeshStandardMaterial({ 
            map: tex, 
            color: 0x222222,
            metalness: 0.9,
            roughness: 0.2
        });
        const mesh = new THREE.Mesh(geo, mat);
        
        mesh.position.y = 3;
        mesh.rotation.z = Math.PI / 4; // Tilted, as if fallen
        
        mesh.userData = {
            isNarrativeLog: true,
            logData: log,
            health: 300,
            worldPos: new THREE.Vector3(wx, region.yLevel + 3, wz)
        };
        
        this.destructibleObjects.push(mesh);
        group.add(mesh);
        
        // Add a pulsing red emergency light
        const light = new THREE.PointLight(0xff0000, 100, 30);
        light.position.y = 4;
        mesh.add(light);
        
        // Add a floating holographic icon (simple sprite-like box)
        const iconGeo = new THREE.BoxGeometry(2, 2, 2);
        const iconMat = new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 });
        const icon = new THREE.Mesh(iconGeo, iconMat);
        icon.position.y = 8;
        mesh.add(icon);
    }
```

</details>

## Learnings for polyjev (recursive — read back before the next game)

- 7 candidate places across 32 files: decide 6, speak 1
- 3 decisions are ROLLED (rng inside) — the cheapest, safest slices: Jev replaces a coin, the coin stays as the fallback. First candidates: decide:ExodusCatalog.pickType, decide:HmbtRoster.pickType, decide:HmbtRoster.pickFormation
- worst case per question at claude-sonnet-5: $0.0119–$0.0139; a $5 sweep buys 360+ questions of the dearest shape
