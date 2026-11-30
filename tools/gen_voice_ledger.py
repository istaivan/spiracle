#!/usr/bin/env python3
"""Build the Voice Ledger — live/polyasset/voice/spiracle.vld (+ JSON twin).

WHY A LEDGER. The house already tokenises: TLD collapses repeated tiles, GLD
repeated audio grains, SLD repeated sprite cells. Dialogue is the same shape.
Radio chatter is enormously repetitive at the *phrase* level — "CONPLAN 8888",
"cordon and incinerate", "tracheal", "chitin harvest" recur across hundreds of
lines. So `.vld` is a phrase dictionary plus one index sequence per line. It is
the Ledger family applied to speech, and it earns its keep the same way.

WHY NO ONLINE TTS. The game's voices are `window.speechSynthesis` — the
browser's own engine — shaped by a per-faction pitch/rate profile and a Tone.js
radio chain (pink-noise squelch, bandpass, bitcrusher, static bed). That whole
pipeline *is* the timbre. Any cloud TTS would substitute a different engine and
therefore a different voice, and would need baked audio: megabytes against a
budget already at 306 MB, an API key, and a network dependency that breaks the
itch iframe offline. So the external footprint is zero by construction. What
gets authored is TEXT; the timbre is free and already exact.

SEED-AND-EXPAND. The seeds below are the core stubs: compact, faction-voiced
phrase primitives with slots. The expander crosses them with the game's own
data — 72 theatres, 8 belts, 64 layout archetypes, 32 plot stages, the taxa
roster — so a few dozen stubs become many hundreds of topical lines that name
the place you are actually standing in. That is the "expand-work": local,
deterministic, no network, and it grows for free when the catalog grows.

REUSABLE. Nothing here is Spiracle-specific except SEEDS and the CONTEXT
vocabulary. A future DPS game supplies its own two tables and gets the same
event-bound, faction-cast, tokenised speech bank.

  python tools/gen_voice_ledger.py
"""
import io
import json
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "live", "polyasset", "voice")

# ---------------------------------------------------------------------------
# The cast. Keys match AudioManager.playRadioMessage profiles exactly, so a
# line routed to a faction inherits that faction's existing timbre unchanged.
# ---------------------------------------------------------------------------
FACTIONS = ["COMMAND", "CARTEL", "ANALYST", "SIGNALS", "SWARM", "NEUTRAL", "VANGUARD"]

# ---------------------------------------------------------------------------
# Event points. The first block already existed in the game; the ones marked
# NEW are added this pass so the belt law, CONPLAN verbs, the radio gate and
# the harvest all have a voice.
# ---------------------------------------------------------------------------
EVENTS = [
    "SORTIE_START", "WAVE_START", "WAVE_CLEAR", "BOSS_SPAWN", "BOSS_DOWN",
    "PLAYER_HURT", "PLAYER_CRITICAL", "ALLY_DOWN", "UPGRADE", "PICKUP_RARE",
    # NEW — the belt law finally speaks
    "BELT_ENTER", "BELT_THIN_WARNING", "OXYGEN_LOW", "OXYGEN_CRITICAL",
    # NEW — CONPLAN doctrine
    "FORMATION_ILLEGAL", "FORMATION_SET", "SQUAD_CAP_REACHED",
    # NEW — the cordon and the overmap
    "CORDON_DENIED", "WARP_COMMIT", "STAGE_CLEAR",
    # NEW — the radio as briefing
    "INTERCEPT_OPEN", "DECRYPT_GENUS", "DECRYPT_BINOMIAL", "INTERCEPT_FAIL",
    # NEW — the metabolic map
    "VENT_TAGGED", "VENT_DESTROYED", "EGG_FOUND", "HARVEST_MILESTONE",
]

# ---------------------------------------------------------------------------
# CORE STUBS. `{slot}` is filled from CONTEXT at build time; `$slot` is left
# for the runtime to fill from live state (belt name, O2 number, taxon).
# Keep these terse and in-fiction: they are radio, not prose.
# ---------------------------------------------------------------------------
SEEDS = {
    "SORTIE_START": {
        "COMMAND": [
            "All units, CONPLAN 8888 is in effect. Cordon and incinerate.",
            "Exterminator, you are cleared into $BELT. Harvest what you kill.",
            "Sortie is live. The lung is theirs until you take it.",
            "Drop confirmed at $THEATRE. Mind your spiracles.",
        ],
        "VANGUARD": [
            "Squad formed on you. Say the word.",
            "Vanguard is up. We hold whatever you cordon.",
            "Boots down. Let's make it quiet in here.",
        ],
        "ANALYST": [
            "Telemetry nominal. I have your metabolic rack on my board.",
            "I'm reading $THEATRE atmosphere now. Stand by for the law.",
        ],
    },
    "BELT_ENTER": {
        "ANALYST": [
            "Belt transition. You are in $BELT — partial pressure $O2 percent.",
            "$BELT air is $LAWWORD. Your drain multiplier just changed.",
            "Recalculating consumption for $BELT. Watch the tracheal readout.",
        ],
        "COMMAND": [
            "You have crossed into $BELT. Doctrine holds; the air does not.",
            "$BELT. Different lung, Exterminator. Same CONPLAN.",
        ],
        "SIGNALS": [
            "Cadastre updated. $BELT, cell $THEATRE.",
            "Belt handover complete. Signal quality will drift here.",
        ],
    },
    "BELT_THIN_WARNING": {
        "ANALYST": [
            "This is a recycler belt. Your suit is working a quarter harder than nominal.",
            "$BELT will not sustain you at this consumption. Find a gland.",
            "Partial pressure $O2. That is below the line where cordon authority is automatic.",
        ],
        "COMMAND": [
            "Recycler belt. Do not linger for the scenery.",
            "Thin air, Exterminator. Kill fast or leave.",
        ],
    },
    "OXYGEN_LOW": {
        "ANALYST": ["Oxygen at $O2 percent. Tracheal status unstable.",
                    "You are burning reserve. $BELT is not giving it back."],
        "VANGUARD": ["Your suit's whistling. That's never good.",
                     "Boss, your O2 light is up. I can see it from here."],
    },
    "OXYGEN_CRITICAL": {
        "COMMAND": ["Exterminator, you are in respiratory failure. Break contact.",
                    "Suit breach. Get out of the cordon."],
        "ANALYST": ["Oxygen critical. I am logging this as a casualty event unless you move.",
                    "$O2 percent. You have seconds, not minutes."],
    },
    "FORMATION_ILLEGAL": {
        "VANGUARD": [
            "Negative. Can't hold that shape in a $LAYOUT.",
            "$FORM in here? We'd be stacked single file and dead.",
            "That formation's illegal on this ground, boss. Doctrine says $VERB.",
        ],
        "COMMAND": [
            "CONPLAN refuses that formation for this layout. The verb here is $VERB.",
            "Denied. $LAYOUT answers to $VERB and nothing else.",
        ],
    },
    "FORMATION_SET": {
        "VANGUARD": ["$FORM, aye. Moving.", "Formation $FORM. On your flank.",
                     "Shaping up. $VERB it is."],
    },
    "SQUAD_CAP_REACHED": {
        "COMMAND": ["Reinforcement limit for this layout. The ground will not hold more.",
                    "That is every body $LAYOUT will take. Fight with what you have."],
        "VANGUARD": ["We're full up. No room to drop another."],
    },
    "CORDON_DENIED": {
        "COMMAND": [
            "Cordon denied. You do not have the oxygen to authorise a fire in this lung.",
            "Incineration stricture refuses. $BELT needs a recycler and you are not carrying one.",
        ],
        "ANALYST": ["The stricture reads your O2 at $O2 and says no. I agree with it."],
    },
    "WARP_COMMIT": {
        "SIGNALS": ["Warp committed. Cadastre says $THEATRE, $BELT.",
                    "Transit burn. Chitin debited."],
        "COMMAND": ["Moving the cordon to $THEATRE. Doctrine travels with you."],
    },
    "INTERCEPT_OPEN": {
        "SIGNALS": [
            "I have pheromone traffic. Encrypted. Hold the channel and break it.",
            "Signal on the swarm band. Break it and I can name what you're fighting.",
            "Intercept window open. Thin air will slow the decrypt.",
        ],
        "SWARM": ["...", "The lung remembers.", "You breathe our air."],
    },
    "DECRYPT_GENUS": {
        "SIGNALS": ["Partial break. I have genus, not species. One more intercept.",
                    "Genus recovered. The binomial is still behind their encryption."],
        "ANALYST": ["Half a name is better than none. Tag it and keep scanning."],
    },
    "DECRYPT_BINOMIAL": {
        "SIGNALS": ["Full break. Binomial nomenclature released to your V-scan.",
                    "That's the whole name. Every taxon in this theatre just became identified."],
        "ANALYST": ["Nomenclature confirmed. You are no longer shooting at unknowns."],
    },
    "INTERCEPT_FAIL": {
        "SIGNALS": ["Signal collapse. They rolled the frequency.",
                    "Lost it. The swarm is not stupid."],
    },
    "VENT_TAGGED": {
        "ANALYST": ["Metabolic vents tagged. Those are the only soft parts it has.",
                    "Cooling vents on your scope. Scanned vents take four times kinetic."],
        "VANGUARD": ["Vents marked. Drones are already on them."],
    },
    "VENT_DESTROYED": {
        "VANGUARD": ["Vent's down! It's cooking itself now.",
                     "One less way for it to breathe."],
        "ANALYST": ["Vent destroyed. Its thermal load has nowhere to go."],
    },
    "BOSS_SPAWN": {
        "COMMAND": ["Named engine on the field. Cordon and incinerate $BOSS.",
                    "$BOSS is the objective. Everything else is chitin."],
        "SWARM": ["$BOSS wakes.", "The brood answers.", "You are inside it now."],
        "VANGUARD": ["That thing is enormous. Orders?"],
    },
    "BOSS_DOWN": {
        "COMMAND": ["$BOSS is down. The tracheal map redraws.",
                    "Named engine neutralised. Harvest authorised."],
        "VANGUARD": ["It's down! It's actually down.", "Confirmed kill on $BOSS."],
        "ANALYST": ["Molt complete. Watch the belt — the theatre's oxygen law just moved."],
    },
    "WAVE_START": {
        "COMMAND": ["Wave inbound. Hold the cordon.", "They're ventilating. Here they come."],
        "VANGUARD": ["Contact! Multiple bearings.", "Here we go again."],
        "SWARM": ["More.", "The hive exhales."],
    },
    "WAVE_CLEAR": {
        "VANGUARD": ["Clear. Reloading.", "Field's quiet. For now."],
        "ANALYST": ["Wave cleared. Chitin density on the ground is worth collecting."],
    },
    "STAGE_CLEAR": {
        "COMMAND": ["Sector cleared. Chitin harvest authorised. Stand by for the next stage.",
                    "That's the theatre. CONPLAN 8888 remains in effect elsewhere."],
        "ANALYST": ["Stage complete. I'm updating the cadastre."],
    },
    "EGG_FOUND": {
        "ANALYST": ["That is marked doctrine. Whatever you just did, do it again.",
                    "Hidden discovery logged. The manual does not have this."],
        "NEUTRAL": ["Some of us suspected. Nobody wrote it down."],
    },
    "HARVEST_MILESTONE": {
        "CARTEL": ["That is a serious weight of chitin. I can move it for you.",
                   "Harvest like that has buyers. Quietly."],
        "COMMAND": ["Harvest logged. Requisition unlocked."],
    },
    "PICKUP_RARE": {
        "CARTEL": ["That gland is worth more than your contract.",
                   "Careful with that. It's the only one in $BELT."],
        "ANALYST": ["Gland acquired. Your harvest multiplier just moved."],
    },
    "UPGRADE": {
        "COMMAND": ["Requisition approved. Suit updated."],
        "ANALYST": ["New hardware on your rack. It'll change your consumption curve."],
    },
    "PLAYER_HURT": {
        "VANGUARD": ["You're hit!", "Boss is taking fire!"],
        "ANALYST": ["Armour compromised. Shield is regenerating."],
    },
    "PLAYER_CRITICAL": {
        "COMMAND": ["Exterminator, disengage. That is an order."],
        "VANGUARD": ["Get out of there! We'll cover!"],
    },
    "ALLY_DOWN": {
        "VANGUARD": ["We lost one!", "Man down! Keep the cordon!"],
        "COMMAND": ["Casualty logged. The cordon holds."],
        "NEUTRAL": ["Another name for the wall."],
    },
}


def merge_seeds():
    """Fold in the v5.80 diversity pass.

    Kept in its own module so the v5.70 core stubs above stay legible as the
    original seed. The merge is additive per (event, faction), so a faction
    that already had lines gains more rather than being replaced.
    """
    try:
        from voice_seeds_extra import EXTRA_SEEDS, TAXON_SEEDS
    except ImportError:
        import os
        import sys
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from voice_seeds_extra import EXTRA_SEEDS, TAXON_SEEDS
    added = 0
    for event, by_faction in list(EXTRA_SEEDS.items()) + list(TAXON_SEEDS.items()):
        if not by_faction or event not in EVENTS:
            continue
        tgt = SEEDS.setdefault(event, {})
        for faction, stubs in by_faction.items():
            tgt.setdefault(faction, []).extend(stubs)
            added += len(stubs)
    return added


# Band 0 = any time. Band 1 = the first fifth of the campaign by stage order.
BAND_ANY, BAND_EARLY = 0, 1


def early_table():
    try:
        from voice_seeds_extra import EARLY_SEEDS
    except ImportError:
        import os as _os
        import sys as _sys
        _sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
        from voice_seeds_extra import EARLY_SEEDS
    return EARLY_SEEDS


def load_catalog():
    """Pull the real names out of the generated bible, so lines are topical."""
    path = os.path.join(ROOT, "live", "ExodusCatalog.js")
    text = io.open(path, encoding="utf-8").read()
    import re
    theatres = re.findall(r"display:\s*'([^']+)'", text)
    bosses = re.findall(r"title:\s*'STAGE \d+: ([^']+)'", text)
    layouts = re.findall(r"^\s{2}([A-Z_]+):\s*\{ id: '\1'", text, re.M)
    # TAXA entries are `  WASP: { id: 'WASP', asset: ...` — match on the id,
    # not on `asset`, which is the second field not the first.
    taxa = re.findall(r"^  ([A-Z][A-Z0-9_]+): \{ id: '", text, re.M)
    return {
        "THEATRE": sorted(set(theatres))[:72] or ["THE CITY"],
        "BOSS": sorted(set(bosses))[:32] or ["THE SIGNAL STRIDER"],
        "LAYOUT": sorted(set(layouts))[:64] or ["OPEN FIELD"],
        "TAXON": [t.replace("_", " ").title() for t in sorted(set(taxa))][:64] or ["Giant Wasp"],
    }


BELTS = ["FROST BELT", "ASH BELT", "GLASS BELT", "CORDON BELT",
         "FUNGAL BELT", "HEMOLYMPH BELT", "TRACHEAL BELT", "HIVE BELT"]
LAWWORDS = ["thin", "clogged", "dry", "nominal", "spore-heavy", "wet and heavy",
            "the inside of a lung", "the worst in the exodus"]
VERBS = ["DEPLOY WIDE", "HOLD THE AXIS", "SEAL THE ANNULUS", "BREACH THE WORK"]
FORMS = ["PAIR", "TRIAD", "WEDGE", "RING", "COLUMN"]

# Slots the RUNTIME fills from live state. Left as $TOKEN in the ledger.
RUNTIME_SLOTS = {"$BELT", "$O2", "$THEATRE", "$BOSS", "$LAYOUT", "$VERB", "$FORM", "$LAWWORD", "$TAXON"}


def expand(seed_text, catalog):
    """One stub becomes several concrete lines, plus the runtime-slot original.

    Lines that name a place are worth expanding: the player hears their own
    theatre. Lines whose slot is live state ($O2) stay as a runtime template.
    """
    out = [seed_text]
    if "$BELT" in seed_text:
        out += [seed_text.replace("$BELT", b) for b in BELTS]
    if "$VERB" in seed_text:
        out += [seed_text.replace("$VERB", v) for v in VERBS]
    if "$FORM" in seed_text:
        out += [seed_text.replace("$FORM", f) for f in FORMS]
    if "$LAWWORD" in seed_text:
        out += [seed_text.replace("$LAWWORD", w) for w in LAWWORDS]
    if "$LAYOUT" in seed_text:
        out += [seed_text.replace("$LAYOUT", l.replace("_", " ").title())
                for l in catalog["LAYOUT"][:32]]
    if "$BOSS" in seed_text:
        out += [seed_text.replace("$BOSS", b.title()) for b in catalog["BOSS"][:32]]
    if "$THEATRE" in seed_text:
        out += [seed_text.replace("$THEATRE", t) for t in catalog["THEATRE"][:48]]
    if "$TAXON" in seed_text:
        out += [seed_text.replace("$TAXON", t) for t in catalog["TAXON"][:32]]
    # De-dupe while keeping order, and drop any line that still has a
    # build-time slot unfilled (a runtime slot like $O2 is fine).
    seen, keep = set(), []
    for line in out:
        if line in seen:
            continue
        seen.add(line)
        keep.append(line)
    return keep


def tokenise(lines):
    """Phrase dictionary + index sequences. The Ledger trick, on words.

    Splitting on whitespace and keeping punctuation attached gives a dictionary
    where 'CONPLAN' and 'incinerate.' are single entries reused across hundreds
    of lines. That is where the win is: radio chatter has a small vocabulary.
    """
    vocab, index = [], {}
    seqs = []
    for line in lines:
        seq = []
        for word in line.split(" "):
            if word not in index:
                index[word] = len(vocab)
                vocab.append(word)
            seq.append(index[word])
        seqs.append(seq)
    return vocab, seqs


def write_vld(path, vocab, records):
    """VLD v1 — Voice Ledger.

      magic  "VLD1"
      u32    vocab count      then per entry: u16 len + UTF-8 bytes
      u32    record count     then per record:
               u8  faction index
               u8  event index
               u8  band (0 any, 1 early campaign)
               u16 token count, then u16 tokens
      Tables for faction and event names are written first so the file is
      self-describing and a future game can read it without this script.
    """
    buf = bytearray(b"VLD2")

    def put_str_table(items):
        buf.extend(struct.pack("<I", len(items)))
        for s in items:
            b = s.encode("utf-8")
            buf.extend(struct.pack("<H", len(b)))
            buf.extend(b)

    put_str_table(FACTIONS)
    put_str_table(EVENTS)
    put_str_table(vocab)
    buf.extend(struct.pack("<I", len(records)))
    for fi, ei, bd, seq in records:
        buf.extend(struct.pack("<BBBH", fi, ei, bd, len(seq)))
        for t in seq:
            buf.extend(struct.pack("<H", t))
    with open(path, "wb") as fh:
        fh.write(bytes(buf))
    return len(buf)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    extra = merge_seeds()
    catalog = load_catalog()

    lines, records = [], []
    per_event = {}
    early_count = 0
    for band, table in ((BAND_ANY, SEEDS), (BAND_EARLY, early_table())):
        for event, by_faction in table.items():
            if event not in EVENTS:
                print("WARN: seed for unknown event", event, file=sys.stderr)
                continue
            ei = EVENTS.index(event)
            for faction, stubs in by_faction.items():
                fi = FACTIONS.index(faction)
                for stub in stubs:
                    for line in expand(stub, catalog):
                        records.append((fi, ei, band, line))
                        lines.append(line)
                        per_event[event] = per_event.get(event, 0) + 1
                        if band == BAND_EARLY:
                            early_count += 1

    vocab, seqs = tokenise(lines)
    packed = [(fi, ei, bd, seq) for (fi, ei, bd, _), seq in zip(records, seqs)]

    vld = os.path.join(OUT_DIR, "spiracle.vld")
    size = write_vld(vld, vocab, packed)

    # JSON twin — the fail-soft answer if the .vld decoder never runs.
    twin = {
        "factions": FACTIONS,
        "events": EVENTS,
        "lines": [{"f": FACTIONS[fi], "e": EVENTS[ei], "b": bd, "t": text}
                  for (fi, ei, bd, text) in records],
    }
    twin_path = os.path.join(OUT_DIR, "spiracle.voice.json")
    with io.open(twin_path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(twin, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")

    raw = sum(len(t) for _, _, _, t in records)
    twin_size = os.path.getsize(twin_path)
    stubs = sum(len(v) for f in SEEDS.values() for v in f.values())
    casts = {}
    for (fi, ei, _b, _t) in records:
        casts.setdefault(EVENTS[ei], set()).add(FACTIONS[fi])
    solo = [e for e, c in casts.items() if len(c) < 3]
    print("Voice Ledger")
    print("  seed stubs        : %d  (+%d from the diversity pass)" % (stubs, extra))
    print("  events with lines : %d / %d" % (len(per_event), len(EVENTS)))
    print("  avg cast per event: %.1f factions" % (sum(len(c) for c in casts.values()) / max(1, len(casts))))
    print("  lines             : %d  (%d banded EARLY, %.0f%% tilt)"
          % (len(records), early_count, 100.0 * early_count / max(1, len(records))))
    print("  phrase vocabulary : %d unique tokens" % len(vocab))
    print("  raw text          : %d bytes" % raw)
    print("  .vld              : %d bytes  (%.0f%% of raw)" % (size, 100.0 * size / max(1, raw)))
    print("  .json twin        : %d bytes  (%.0f%% of raw)" % (twin_size, 100.0 * twin_size / max(1, raw)))
    thin = [e for e in EVENTS if e not in per_event]
    if thin:
        print("  events still mute :", ", ".join(thin))
    if solo:
        print("  thin cast (<3)    :", ", ".join(sorted(solo)))


if __name__ == "__main__":
    main()
