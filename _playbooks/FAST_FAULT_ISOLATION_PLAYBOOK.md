# Fast Fault Isolation Playbook

## Windows launcher fault classification

`ENOENT` naming a Bash executable means the host could not spawn its configured shell; it is not evidence that the user denied permission. First preserve cwd and invoke the sibling tool through its supported entry point. Polyasset requires package context and UTF-8 (`PYTHONPATH=D:\DPS Polyasset UE5 Tool`, `python -X utf8 -m polyasset`). Polyitch requires its compiled Rust binary or documented PowerShell launcher. Only after these probes fail should the tool itself be marked blocked.
 — get the indication sooner

**Portfolio law for every DPS game.** How to go from *"something is broken"* to
*"this line, in this file"* in minutes instead of a session.

© 2026 Douglas P. Stoothoff · **Philosophy: additive only.**

**Forged on:** Glacier Aid Call v6.56 → v6.58, 2026-08-06. One reported fault —
`THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN` — cost
most of a session and produced **four wrong theories and one retracted
conclusion** before the actual cause was found. The cause was eleven characters
of a comparison operator. Everything below is the difference between how that
went and how it should have gone.

Related: `AGENTIC_SESSION_HYGIENE_PLAYBOOK` (keep the host alive while you do
this) · `NATIVE_WASM_3D_PLAYBOOK` (the kernel/geometry contracts being tested)
· `ADDITIVE_IDENTITY_PLAYBOOK` (the sentinel class of bug)
· `POLYGLOT_ITCH_PLAYBOOK` (polyitch — extra languages in the itch HTML zip)
· `POLYASSET_PLAYBOOK` (polyasset — extra file formats in the itch HTML zip)

**Landing pads — keep in sync:**
`D:\DPS Phaser Projects\FAST_FAULT_ISOLATION_PLAYBOOK.md`
`D:\DPS Unreal Engine Projects\FAST_FAULT_ISOLATION_PLAYBOOK.md`

---

## Vite fault-isolation checkpoint

For Vite-based browser games, isolate failures in this order: source syntax/type checks, `vite build`, offline loading of the generated `dist/` tree, then optional polyitch/polyasset grafts. A failed optional graft must not obscure a healthy Vite web trunk. Check archive root layout and relative asset URLs before investigating native or UE5 paths.

---

## The one sentence

> **Instrument first, theorise second: spend the first ten minutes making the
> program tell you where the fault is, not making yourself smarter about where
> it might be — and never compare two builds that were not driven identically.**

---

## The case that forged this, measured

| Step | What it cost | What it yielded |
|---|---|---|
| Reading code and reasoning about likely causes | ~half the session | 4 wrong theories (`propBase`, `baseStation`, `centreAt` clamping, corridor array lengths) |
| Building a Node driver for the game logic | ~20 min | Ruled out the whole simulation. Real progress, wrong half of the system |
| Building a browser probe that reproduced it | ~20 min | Confirmed the fault is real and renderer-side |
| Bisecting by reverting files | ~4 browser runs | **Inconclusive**, because the runs were not controlled |
| An uncontrolled 6.56 vs 6.57 comparison | 2 runs | **A confident WRONG answer** — "v6.57 introduced it" — later retracted |
| **Tagging every geometry with its creation stack** | **~10 min, 1 run** | **`Beams.geometry (bridges.js:498)`. Done.** |

The last row is the whole playbook. It was done last. It should have been done
first, and it is now one command: `node tools/probe_browser.mjs`.

---

## 1. INSTRUMENT BEFORE YOU THEORISE

A NaN, a crash or a wrong number is **evidence that the program can be made to
produce on demand**. Reasoning about which of forty call sites might be
responsible is guesswork with a plausible-sounding narrator; wrapping the API
that receives the bad value costs ten minutes and returns a filename.

### The birth-tag pattern (the single most valuable trick here)

When a value is discovered bad far from where it was created, **wrap the
constructor / setter to record the creation stack on the object**, then print
it at the point of discovery.

```js
var oSet = THREE.BufferGeometry.prototype.setAttribute;
THREE.BufferGeometry.prototype.setAttribute = function (n, a) {
  if (n === 'position' && !this.__birth) this.__birth = new Error().stack;
  return oSet.apply(this, arguments);
};
```

Now the NaN does not say *"a geometry somewhere is bad"*. It says
`Beams.geometry (bridges.js:498) | rebuildCity | framePhase`.

**Generalises to anything with a create-here / fail-there gap:** a track that
loads wrong, a mission resolved against the wrong stage, a material that leaks,
a cached geometry that is reused after being poisoned. If you find yourself
asking *"but who built this one?"*, stop and tag births.

### Corollary — the console is evidence, so make it a gate

`node tools/probe_browser.mjs` fails the build on **any** console error,
uncaught throw, or NaN geometry, with the birthplace printed. Warnings a player
would scroll past are exactly the ones that turn out to be a truncated buffer.
This project shipped ~210 `toNonIndexed()` warnings a session; behind them was
a genuine merge that wrote past the end of a typed array.

**Rule: a shipped build prints nothing to the console. Anything it does print
is either a defect or belongs on an explicit ignore list with a reason.**

---

## 2. DETERMINISM BEFORE COMPARISON — the expensive one

**An uncontrolled A/B is worse than no A/B, because it answers confidently and
wrongly.**

This session compared v6.56 and v6.57 by "driving both the same way". The seed
came from `Date.now()`, so each boot rolled a different mission, on a different
stage, starting at a different milepost. v6.56 reported no fault — *because
that run never drove past the bridge that was breaking*. The conclusion drawn
("v6.57 introduced the NaN") was wrong and had to be retracted publicly. The
guard had been wrong since bridges existed.

Current browser-testing practice says the same thing in one line: **prefer
determinism over retries — make time, RNG and input controllable so flake is
removed at the source** rather than papered over with re-runs.

### What that means concretely

1. **Every game must be able to boot into a pinned run.** Glacier Aid Call now
   takes `?seed=&stage=&era=&month=&diff=&hour=&mission=` and overrides
   `sel` from the query string. No parameter present = no behaviour change, so
   players and the itch page are untouched. **Add this to every DPS title.**
   It is ~15 lines and it is the enabler for everything else in this file.

   **AND THEN TEST THAT IT ACTUALLY PINS — this is not a formality.** The
   first cut of the hook here set `sel` at boot and stopped. Two probe runs
   with the *same seed* still landed on different stages, because the ATTRACT
   LOOP rerolls month, era and seed every 30–50 s while the title screen demo
   plays, and a probe sits on the splash for ~13 s. The reroll fired
   underneath the pin.

   **A determinism hook that is silently overwritten is worse than none**: it
   makes an uncontrolled comparison *look* controlled. Any code path that
   randomises a pinned field — attract loops, demo modes, "surprise me"
   buttons — must consult the pin. Verify by running the probe twice and
   diffing the reported stage and position; if they differ, the hook is a lie.

   Note the ordering trap too: with `mission=-1` (dispatcher's choice) the
   stage is rolled *from the seed*, so pinning the seed alone gives you a
   reproducible run but not a **chosen** one. Pin the mission when a specific
   road must be driven.
2. **Pin the same values on both sides of any comparison.** Same seed, same
   stage, same era, same month, same soak length.
3. **State the control in the report.** "6.56 clean / 6.57 NaN" is not a result
   unless the two ran the same road.
4. If the fault is positional (it usually is — this one lived at a specific
   bridge), **sweep** the pinned parameter rather than trusting one sample.

---

## 3. BISECT THE ARTEFACT, NOT YOUR MEMORY

This project keeps **300+ historical dual zips on disk**. That is not clutter,
it is a **corpus of known-good and known-bad builds** — the most valuable
debugging asset in the folder and it was never used as one.

With a deterministic probe that exits non-zero on failure, "when did this
break" is a **binary search over the zip corpus**: ~300 versions is **~8 runs**,
about five minutes each, and it is unattended.

```text
[ ] pick a known-good and a known-bad version
[ ] extract live/ from the midpoint zip to a scratch dir
[ ] node tools/probe_browser.mjs --root <scratch>/live --stage X --seed Y
[ ] exit 0 -> good half, exit 1 -> bad half. Repeat.
```

This is **delta debugging** (Zeller's `ddmin`) applied at version granularity:
binary-search the change set, keep the subset that preserves the failure,
increase granularity. The literature's guarantee is a 1-minimal failing subset;
here the practical win is that a machine does it while you do something else,
and it cannot talk itself into a wrong theory.

**Then bisect WITHIN the version by file**, the same way — swap one module at a
time from the known-good tree. Note the trap that bit this session: **each of
those runs must also be controlled** (§2), or the bisect returns noise.

---

## 4. VALIDATE AT THE BOUNDARY, NOT AT THE CRASH SITE

The numerical-computing world has one standing rule for this class and it is
worth importing wholesale: **do not wait until the crash to check — trap at the
instruction that creates the bad value.** Native code does this with
`feenableexcept(FE_INVALID | FE_DIVBYZERO | FE_OVERFLOW)`, which stops exactly
where a NaN is born rather than hours later where it is finally noticed.

JavaScript has no such trap, so the equivalent is **explicit `isFinite()` at
API boundaries** — every function that writes into a shared buffer validates
what it was handed.

### Why this matters more than it sounds: NaN is contagious

One NaN vertex poisons the **whole** geometry's bounding sphere. A NaN bounding
sphere fails every frustum comparison. So one bad member out of thousands took
an entire bridge out of the world and printed an error **every frame for the
rest of the session**. The blast radius of one bad number is not one object.

### THE GUARD THAT CANNOT SEE NaN — check every one of these

```js
if (L < 1e-4) return;     // NaN < 1e-4 is FALSE. NaN sails straight through.
if (x > 0) { ... }        // same
if (v >= lo && v <= hi)   // same
```

**Every comparison against NaN is false, including `!==`.** A guard written
with `<` or `>` does not reject NaN, it *admits* it — and it looks completely
correct in review. This is already a field note in `NATIVE_WASM_3D_PLAYBOOK`
(the `Track.n` / `Track.count` incident, where `undefined - 2` disabled every
bridge in the game for months). **It has now caused two separate multi-hour
incidents in one project.** Promote it from anecdote to checklist:

```text
[ ] Every early-return guard on a COMPUTED value is written so NaN takes it:
        if (!(L >= 1e-4)) return;      not   if (L < 1e-4) return;
[ ] Every function writing to a shared vertex / physics buffer isFinite()s
    its arguments and REFUSES rather than writing
[ ] The refusal is counted, not silent (Beams.rejected), so it is visible
[ ] A second fence at the buffer boundary refuses to emit a poisoned array
```

A refused member draws nothing. A poisoned one destroys the object and the
frame budget.

### Grep for it

```bash
grep -nE 'if \([A-Za-z_.]+ *[<>]=? *[0-9.e-]+\) *(return|continue)' live/js/*.js
```

Every hit is a candidate, but **expect a low hit rate and triage honestly** —
run on this project it returned ~25 lines of which most were benign: era
comparisons on integer years, carve amounts on literal constants, and
`if (N < 3) return;` where `N` is an array `.length` and therefore cannot be
NaN. The ones that matter operate on a value derived from **external data, DEM
samples, track interpolation, arithmetic on another module's output, or user
input** — anything that can arrive `undefined` and become `NaN` by subtraction.

Sort the hits by "could this operand ever be `undefined`?" and ignore the rest.
The grep is a cheap net, not a verdict.

---

## 5. TEST THE ACT, NOT ONLY THE ARITHMETIC

At the time of the v6.57 showstopper this project had **fourteen green
harnesses** and none of them had anything to say about it, because every one
tested *data* — geometry tables, placement, mileposts, kernel parity. **Nothing
drove the vehicle, and nothing opened a browser.**

Two whole categories of fault were therefore invisible:

| Category | Why the data harnesses miss it | The gate that catches it |
|---|---|---|
| Only exists in a real renderer / real WebGL | no browser in the battery | `tools/probe_browser.mjs` |
| Only exists while DRIVING (surface, control, per-frame feel) | no simulation loop in the battery | `tools/harness_control.mjs` |

**Rule: for every player-facing verb the game has — drive, steer, brake, fork,
arrive — there is a harness that performs it.** Testing the table the verb
reads from is not testing the verb.

---

## 6. MEASURE THE STATISTIC THE PLAYER FEELS

Douglas: *"no left right arrow lateral control."*

The first harness written for that measured **net lateral drift over 900
frames** at full lock — and **passed on the known-bad build**. Corrugation is a
zero-mean oscillation, so it averages out: the rig still drifted a metre and
the number looked healthy while every individual frame was being fought.

The statistic that matches the complaint is **per-frame authority**: the mean
applied lock in the commanded direction, and the fraction of frames where the
wheel went the *other* way. That distinguishes "rough road" from "lost road";
the aggregate cannot.

**Rule: when the report is about FEEL, do not aggregate. Aggregation is exactly
the operation that destroys the evidence.** Ask what the player notices — a
moment, a jolt, a frame — and measure at that resolution.

---

## 7. RED-FIRST: A TEST YOU HAVE NEVER SEEN FAIL IS NOT A TEST

**Every new regression test must be run against the known-bad build and
observed to FAIL before it is trusted.** The corpus of old zips (§3) makes this
nearly free.

This session produced two false-green tests before it produced a real one:

- the steering harness that measured the wrong statistic (§6) and passed on the
  known-bad code;
- a NaN sweep over every new model that **silently tested nothing**, because
  the geometry helper falls back to a plain `BoxGeometry` when `AidGeo` is not
  initialised — so the fixture was never real. It printed green over an
  untested surface.

Both were caught only because they were deliberately pointed at broken code.

```text
[ ] New harness written
[ ] Pointed at the known-bad artefact -> observed to FAIL, for the right reason
[ ] Pointed at the fixed build -> observed to PASS
[ ] Fixture asserted: a SKIP is a FAILURE, never a silent pass
```

**A harness that skips is worse than a missing harness**, because it occupies
the slot where a real one would go and reports a colour it has not earned.

---

## 8. WHEN THE FIX AND THE THEORY DISAGREE, THE MEASUREMENT WINS

The washboard was a compelling explanation for the lost steering: on Hannegan
the corrugation term alone reaches ±0.83 of lock with rock spikes on top, and
the sum was clamped to ±1. It reads like a saturated channel.

**The measurement refuted it**: mean applied lock 0.81–0.93 in the commanded
direction, wheel wrong-way on 0.6–2.0 % of frames, on the known-bad build.

The bounding change was kept because it was independently right, **and the
source comment now says the theory was disproved** rather than claiming a fix
that was never demonstrated. Writing "this fixes X" into a codebase when X was
never reproduced is how the next person loses a session.

```text
[ ] Reproduced?           if no, say NOT REPRODUCED — do not claim a fix
[ ] Fix verified to remove the reproduction?
[ ] The comment describes what was MEASURED, not what was suspected
```

---

## 9. THE LADDER — cheapest indication first

Run **in this order**. Each rung is cheaper than the one below and rules out a
large region.

| # | Probe | Cost | Rules out |
|---|---|---|---|
| 1 | `node --check` on every changed file | 2 s | syntax |
| 2 | Grep for the NaN-blind guard pattern (§4) | 10 s | the known repeat offender |
| 3 | Node driver: run the game logic headless, watch published state for non-finite | 30 s | the entire simulation |
| 4 | `tools/harness_control.mjs` — drive every stage, check authority + NaN | 90 s | control, surface, roadway width |
| 5 | Full harness battery | 5 min | data, placement, parity |
| 6 | **`tools/probe_browser.mjs`** — real Chrome, console as gate, birth-tagged NaN | 90 s | **everything renderer-side** |
| 7 | Version bisect over the zip corpus (§3) | ~8 unattended runs | *when* it broke |

**Rungs 1–4 and 6 together are under four minutes.** The session this playbook
came from spent hours below rung 6 without ever climbing to it.

---

## 10. AN UNEXPLAINED CONSTANT **IS** THE LEAD — do not walk past it

The v6.58 "no lateral control" fault was visible in an early diagnostic dump
and was walked past **twice**:

```
input layer while RIGHT held: {"steer":0.18670576810836792, ...}
```

Two things about that number should have stopped everything:

1. **It is impossible.** The keyboard path writes `0`, `+1` or `-1` and
   nothing else. `0.1867` cannot be produced by the code being investigated,
   so some *other* code is writing it.
2. **It was byte-identical across two separate runs.** Genuine noise varies.
   A repeating irrational-looking constant is a *value being read from
   somewhere*, not a computation going wrong.

It was a **gamepad resting on a desk**. `sample()` wrote the keyboard's steer
and then overwrote it with `-ax` from the left stick, because the analogue
blocks were assignments rather than fallbacks and the dead zone (0.12) was
smaller than an ordinary stick's resting drift. The arrows were read, written,
and discarded one line later, every frame, on every stage.

It was found only after the user supplied a precise repro. **It could have been
found in the first ten minutes from that one line of output**, and the whole
"the washboard is saturating the steering" theory — which cost real time and
was disproved by measurement — would never have been written.

```text
[ ] Any number in a diagnostic dump you cannot explain gets chased FIRST
[ ] "Impossible given this code path" means the value comes from another path —
    find which, do not rationalise it
[ ] A constant that repeats EXACTLY across runs is being read, not computed
[ ] Do not file it as noise because the run "mostly worked"
```

### The general rule this instance teaches

**When several input sources write one field, they must COMBINE by precedence,
never by assignment order.** Last-writer-wins across devices means the *least
recently touched* device — a controller nobody is holding, a stale touch
pointer whose `touchend` never arrived — silently outranks the one the player
is actually using. State the precedence explicitly:

> **The active device wins, and a held key is active.** An analogue source may
> only speak on an axis the keyboard is silent on.

Grep any input layer for this shape:

```bash
grep -nE 's\.(steer|throttle|brake|yaw|cyclic) *= ' live/js/input.js
```

Every bare assignment after the first is a candidate overwrite.

---

## 11. WHAT NOT TO DO

| Anti-pattern | Why it costs a session |
|---|---|
| Reading code to form theories before instrumenting | Produces confident narratives; the program will simply tell you |
| Comparing two builds without pinning seed + stage | Confident wrong answers (this is how "v6.57 introduced it" happened) |
| Guards written `if (x < eps) return;` on computed values | NaN passes every one of them |
| Trusting a new harness that has never been seen to fail | Two false greens in one session |
| A test that skips when a fixture is missing | Occupies the slot a real test would fill |
| Aggregating a per-frame complaint | Averaging destroys the evidence |
| Claiming a fix for something never reproduced | The next person re-debugs it from a false premise |
| Treating console warnings as cosmetic | ~210/session hid a real buffer truncation |
| Ignoring the 300 zips on disk | That is a bisection corpus, not clutter |
| Walking past a number you cannot explain | `0.1867` in a dump was the whole answer, twice ignored (§10) |
| Input sources that assign rather than combine | A controller nobody is holding outranks the player |

---

## Field notes

- **2026-08-06 (Glacier Aid Call v6.56–6.58) — this playbook's incident.**
  Reported: NaN bounding sphere + lost steering, "starting 6.57", default
  stage. Actual: `Beams.prototype.box` in `bridges.js` guarded degenerate
  members with `if (L < 1e-4) return;`, and `NaN < 1e-4` is false, so one
  non-finite coordinate wrote 36 NaN vertices and took a whole bridge with it.
  **Pre-existing, not a v6.57 regression** — a v6.56 build reproduces it once
  the comparison is controlled. The steering half was never reproduced and is
  recorded as such. Delivered: `probe_browser.mjs`, `harness_control.mjs`, the
  `?seed=&stage=` determinism hook, and this file.

- **The meta-lesson, and it is the one worth keeping.** Every individual step
  taken in that session was reasonable. The failure was ORDERING: the cheapest,
  most informative probe was built last. Rung order is not a style preference,
  it is the entire difference in cost.

---

*Append a dated field note when an incident teaches something new. Do not
rewrite history. Keep landing pads in sync when this file changes.*

- **2026-08-12 — polyitch (extra languages, still a browser zip).**
  UE5 does not export HTML5. To impress jam runners with Rust / Zig / Go /
  AssemblyScript / Python / clang kernels *without* replacing the JS client,
  use `D:\DPS Polyglot UE5 Tool\polyitch` (`tools\polyitch.ps1`). Doctrine
  and graft rules: `POLYGLOT_ITCH_PLAYBOOK.md` on both landing pads.

- **2026-08-12 — go-polyglot standing rules (Rider of the Nine Planes).**
  Douglas: every "go polyglot" / "fully showcase the languages" ask is
  additive. Each language does a real job (not a decorative add). JS twin
  for every export. Do not break an existing kernel ABI. If polyitch
  breaks the page, fix the tool. HOW THIS WAS MADE (last in the deck) may
  name languages by job; title/story stay in-fiction. Full doctrine:
  `POLYGLOT_ITCH_PLAYBOOK.md` §Standing rules.

- **2026-08-12 — itch HTML zip just works (every go-polyglot).**
  Douglas: after a polyglot graft the usual itch HTML zip must still
  Play in a browser. Glue fetches Wasm via `import.meta.url` (page-
  relative `pkg-clang/…` 404s on itch). Version = `0.01 × magnitude`,
  same title-screen spot as before the graft. Ship itch **and** FULL,
  keep-forever. Doctrine: `POLYGLOT_ITCH_PLAYBOOK` §Itch HTML zip just works.

- **2026-08-12 — playbook and tool grow together (every polyitch stumble).**
  Douglas: each time polyitch hits a problem, fix the *tool* and append
  a dated field note to `POLYGLOT_ITCH_PLAYBOOK` in the same sitting.
  Sync landing pads. Do not leave a game-only workaround. Doctrine:
  `POLYGLOT_ITCH_PLAYBOOK` §The playbook and the tool grow together.

- **2026-08-12 — installs stay on D: (C: was reclaimed).**
  Douglas: C: space was restored on purpose. When tweaking polyitch *or
  any other needed tool*, new compilers / workloads / SDKs unpack under
  `D:\toolchains`. Probe `TOOLCHAIN_REGISTRY.md` first. Do not spend
  reclaimed C: on a default winget / emsdk / VS install.

- **2026-08-12 — obviously no brand-new ~50 GB on C:.**
  Douglas: C: was reclaimed on purpose. Do not install a new UE / emsdk /
  VS / wasm-tools / any ~50 GB tree onto C:. That upsets the balance we
  just achieved and it upsets the user. Large = `D:\toolchains` or ask.

- **2026-08-12 — line-count block, every DPS game.**
  Douglas: the per-language table + grand total at the top of the main
  MD (`ROADMAP.md`) is house convention, not one title. Same markers,
  same spot. A go-polyglot adds a row for every extra language.
  `tools/linecount.py` owns the block. Doctrine:
  `POLYGLOT_ITCH_PLAYBOOK` §Line count.

- **2026-08-12 — first go-polyglot version jump is large.**
  Douglas: still `0.01 × magnitude`, but a first polyglot is
  +0.08–0.15 (cross-cutting / foundational), not a UE5-only or
  one-language +0.01. Modestly impressive. Later polyglot polish
  can be small. Doctrine: `POLYGLOT_ITCH_PLAYBOOK` §Versioning a go-polyglot.

- **2026-08-12 — first go-polyglot jump: do it and say so.**
  Douglas: first polyglot is +0.08–0.15, modestly impressive. Also
  *write* the arithmetic in the ROADMAP log and name the increment.
  A silent VERSION change is not a ship. Doctrine:
  `POLYGLOT_ITCH_PLAYBOOK` §Versioning a go-polyglot.

- **2026-08-12 — FULL zip is not the itch HTML upload.**
  Douglas: itch HTML playables choke past ~1000 files. After a
  go-polyglot the FULL zip often exceeds that. Upload only `-itch.zip`
  as Kind=HTML. FULL is the archive. Doctrine:
  `POLYGLOT_ITCH_PLAYBOOK` §Itch HTML zip just works.

- **2026-08-12 — peristaltic loop (JS front-foot, then a sweep).**
  Douglas: after a game is polyglot, new features still land in JS first
  — casual chat, agent writing in tandem. Then a fresh sweep looks for
  targets of opportunity; those distillates go in the flashy languages
  on the new version. JS twins stay. Doctrine:
  `POLYGLOT_ITCH_PLAYBOOK` §The peristaltic loop.

- **2026-08-12 — we talk in JS because the frame is a web game.**
  Douglas: JS is the chat / front-foot language *because* the shipping
  frame is a browser zip. Exception: the jam says no web game, it has
  to be an EXE — then the front-foot is the native trunk. Do not invent
  a JS client to keep the loop. Doctrine:
  `POLYGLOT_ITCH_PLAYBOOK` §The peristaltic loop.

- **2026-08-13 — polyasset (extra file formats, still a browser zip).**
  Sibling of polyitch. Niche / retro / house formats (DOI, DOA, TLD, GLD)
  ride inside the Kind=HTML zip with a PNG/WAV twin. Tool:
  `D:\DPS Polyasset UE5 Tool` (`tools\polyasset.ps1`). Doctrine:
  `POLYASSET_PLAYBOOK.md`. Agents: run `suggest` and *ask* before a
  convert. Do not replace the Music System. Installs on D:\toolchains.

- **2026-08-13 — every game is a recursion; console over GUI.** Two
  standing rules Douglas states for **both** house tools (`polyitch`,
  `polyasset`):
  **(1)** They are **agentically, recursively improved on every game they
  are used with** — the first time and all subsequent times, not only
  when something breaks. A real game finds what a fixture cannot. Expect
  a tool change per go-polyglot / go-polyasset; a sitting that shipped a
  game and left the tool folder untouched is the suspicious one.
  **(2) Console over GUI, always.** "Do not open Mixcraft / Photoshop /
  Unity / the UE editor" generalises: if a job has a command-line
  version, run that. Heavy desktop UIs eat RAM, are slow to drive, and
  push pixels instead of information. The CLI is sleek, quiet,
  low-bandwidth, and it leaves a log. Host-health rule — see this
  playbook's own RAM guidance.
  Full text: `POLYASSET_PLAYBOOK` / `POLYGLOT_ITCH_PLAYBOOK`
  §The playbook and the tool grow together · §Console over GUI.

- **2026-08-13 — two tools, one file budget.** polyitch and polyasset
  graft into the **same** runnable itch build, which has two hard-ish
  ceilings: **~1000 files** (warn at 800) and **500 MB** (warn at 400).
  polyasset is the expensive one — a naive convert writes four files per
  still, so a 200-still game is +800 files by itself. Both tools now keep
  a shared, additive ledger at `.polybudget.json` beside `index.html` and
  report the **combined** headroom, nagging early on either ceiling.
  Room is bought with `polyasset convert --pack` (all house files ride
  inside one `bundle.pax`, read back via the browser's native
  `DecompressionStream` — N files become 1), `--best` (only the format
  that wins), `--why better`, and automatic twin reuse. The PNG/WAV twin
  is never packed away or skipped. **`_ARCHIVE_FULL.zip` is not
  Kind=HTML and may blossom — it cannot hurt the `-itch.zip` or the
  `_FULL.zip`, because it is built from a different file set** — but say
  that only after verifying the overflow really sits outside the web
  root; both tools check before offering the reassurance.
  Full doctrine: `POLYASSET_PLAYBOOK` / `POLYGLOT_ITCH_PLAYBOOK`
  §Two tools, one file budget.

- **2026-08-13 — prior versions of the tools, and dating one.** The
  counterweight to "improve the tool on every game": both `polyitch` and
  `polyasset` now keep `prior versions\` exactly the way the games do
  (`tools\snapshot.py` in each). Snapshot **after** the tests pass —
  the shelf holds verified-good states — never overwrite, never delete
  one to tidy up. Without this, enough eager self-improvement in a row
  gives you *"these tools used to work great, now there's a runaway
  worsening"* with nothing to diff against.
  **Paleontology:** `POLYASSET_PLAYBOOK` `ROADMAP.md` §1 and
  `polyitch/CHANGELOG.md` are stratigraphic columns, newest layer on top.
  Every entry must say what changed **and what was wrong before it** —
  that second half is the fossil that lets a future agent *date* a tool
  it did not build, from the behaviour it observes, and pick the right
  snapshot. A layer that says only "added X" has no fossils in it. The
  same habit is worth keeping in a game's ROADMAP.
  See §Prior versions (and how to date a tool you find) in both
  playbooks.

- **2026-08-13 — the polyasset brag-board, under the line count.** House
  convention for **every** DPS game, current and upcoming. If a game has
  had a go-polyasset, its **main `ROADMAP.md`** carries a second generated
  block **directly beneath the line-count totals** — right after
  `<!-- LINECOUNT:END -->`, between `<!-- POLYASSET:START -->` and
  `<!-- POLYASSET:END -->`. It lists the **unusual formats** actually in
  the zip, one row per extension with a leading dot (`.doa`, `.tld`,
  `.ndc`, `.dxf`, `.mdl`, …), file counts, bytes, and a sentence on **why
  each was worth making**; then what polyasset **derived rather than
  converted** (ornaments with the track and notes they quote, accents with
  coverage, 9-patches with the shrink factor), each with its honest ratio;
  then **what was dropped as brag**. Keep that last part — a board that
  only lists wins is an advertisement, one that shows what was thrown away
  is a record.
  Generated by `polyasset inventory --path <game> --write`, regenerated
  every version, **never hand-edited and never moved**, exactly like the
  line-count block above it. **Code first, then the formats** — that
  ordering is deliberate. A game that never ran polyasset gets no block at
  all rather than an empty one.
  Full doctrine: `POLYASSET_PLAYBOOK` §The brag-board ·
  `POLYGLOT_ITCH_PLAYBOOK` §Line count (every DPS game).

- **2026-08-13 — the compression menu, and making the advice outlive the
  chat.** When a build nears itch's ~1000-file / 500 MB Kind=HTML ceilings,
  room is bought **in this order**: `convert --pack` (every house file inside
  **one** `bundle.pax`, read back with the browser's native
  `DecompressionStream` — **N files become 1**, by far the biggest saving) ·
  `convert --best` (only the format that wins, ~3→1) · `--why better` (drop
  pure brag) · twin reuse (an already-shipping `.png` IS the twin — free) ·
  `--nineslice` (a UI frame at ~1% of its size) · `cycle` / `--mood`
  (animation with no new frames; a new creature from a remap) ·
  `polyasset_archive\` (outside the web root, ships in the uncapped
  `_ARCHIVE_FULL.zip`).
  **And the advice gets written down, not said.** A recommendation that lives
  only in a chat log is already lost, so `polyasset budget --path <game>
  --write` splices the ceilings and that menu into the game's **main
  `ROADMAP.md`**, between `<!-- POLYBUDGET:START/END -->`, directly under the
  brag-board — regenerated, never hand-edited. **Standing rule: any pass that
  pushes a game past 800 files or 400 MB ends with `budget --write`**, so the
  next person to open the ROADMAP gets the reminder whether or not anyone
  remembered to give it.
  Full doctrine: `POLYASSET_PLAYBOOK` §Buying room (the compression menu).

- **2026-08-15 — need vs brag.** A need run is not a brag run. Brag
  picks costumes off the shelf. Need may **invent** a file format —
  tokenization or another compression trick — drawn from stale or
  current internet (a data-scientist post or preprint examining
  something just found) or from a rare niche advantage of a strange
  existing format. Need is the sitting; better is the file verdict
  after. `--why need` is the next tool sitting (v1.16); until it
  ships, the agent researches by hand, writes spec + Python + JS +
  twin, and names the motive. Do not invent a format to have invented
  one. Full doctrine: `POLYASSET_PLAYBOOK` §Need vs brag.

## Budget-aware shipping and boot labels (pointer) — 2026-09-26
See MIGRATION_BATCHING_PLAYBOOK §Budget-aware shipping (Codex/Astra reads its own usage meter via `tools/budget_gate.py`; ships through `tools/ship_detached.ps1`) and §Boot labels, the dump, and failing fast (`fotf-trace.js` § lines, `tools/_perf/boot_dump.txt`, `esm_check.mjs`; `node --check` misses ES-module errors).

## Closer to real (pointer) — 2026-09-26
See POLYASSET_PLAYBOOK §Closer to real: stills AND sounds (polyasset v1.24): `photo`/`record` for license-clean real photographs and recordings with provenance, `pbr` maps, a path-traced bake + `finish`, `master`/`radio`, `ir`/`raytrace` impulse responses (ray-traced through your own geometry), and `calls` for real animal-call voices. Offer them unprompted when the triggers there fit.

## Itch tree-shaking before media trimming (pointer) — 2026-09-26
When an itch zip nears its ceiling, run `polyasset shake` first (POLYASSET_PLAYBOOK §Asset tree-shaking): it ships only the assets the game's code can load, sets the rest aside for FULL, ARCHIVE_FULL and the EXE (nothing is deleted; the itch zip carries `itch-shake.json`), and is proven by booting the extracted itch build. FOTF v26.51: 489.8 MB to 398.6 MB with every music track kept. Never drop music unasked.

## Hull livery and running lights (pointer) — 2026-09-26
Any space game with ships: lights ON the body, all hull lettering (name, prefix, registry) ON the hull and conforming (flat / arc / band, mixed by class in the spirit of classic starship livery; never bridging gaps; omit rather than float). See MIGRATION_BATCHING_PLAYBOOK §Hull livery and running lights; FOTF reference `live/hull-conform.js`, gate `tools/probe_hull_conform.js`.


<!-- DPS:GEMINI-RELAY:2026-09-27 -->
## Gemini production relay — 2026-09-27

Gemini: read [GEMINI_PLAYBOOK.md](GEMINI_PLAYBOOK.md) before continuing this workflow.
Recover the latest evidenced checkpoint, preserve local additions, and finish a verified increment with an executable handoff.
Discover this host's actual tools and permissions; a chat payload is not a local execution receipt.
Follow this playbook's specific gates and current project instructions; the relay adds no waiver.

- **2026-11-07 — vork is on D: (headless 3D/VFX, called through polyasset).** The official, unmodified
  vork renderer (Nullframe, Inc.; source-available, free during its research preview, commercial use and
  agents allowed) lives at `D:\toolchains\vork` (on PATH; retired versions in
  `D:\toolchains\vork-prior`). Call it **through polyasset**, never bare:
  `polyasset vork render | turntable | scenes | guard | status`. Every call checks GitHub for a newer vork
  and upgrades it cleanly (hash-checked, licence-gated, smoke-tested, the old tree kept), and the learnings
  from that install come back into polyasset and the playbooks. Every render is **forecast first** (time
  and RAM; a slow or "ambitiously slow even for vork" job stops for `--go`, which only the user gives) and
  runs under **gentle with the easy button** (every before -> after RAM line is repeated in chat). Use it
  for our own stills, pre-rendered sprite turntables and clips: previs, look, then final. Never ship vork
  inside a game, never run it as a render service; what we render is ours, assets keep their own terms.
  Full doctrine: `POLYASSET_PLAYBOOK` §vork · `TOOLCHAIN_REGISTRY` (vork row).

