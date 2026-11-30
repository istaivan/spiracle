// CONPLAN 8888 formation legality.
//
// WHY D: the table is built at compile time (CTFE). A formation that
// is illegal in a corridor is a fact the compiler already knows, not a
// branch the swarm has to discover. betterC, no GC, export extern(C).
// Twin: live/HmbtRoster.js pickFormation.
//
// v5.52: all 64 layouts, not three. Every archetype in ExodusCatalog gets a
// terrain CLASS, and the class is the CONPLAN verb — the thing the command
// HUD prints and the thing that refuses a formation. The masks below are
// computed by CTFE at compile time from the class table, so the shipped
// .wasm carries the answer, not the derivation.

// form codes: 0 none, 1 pair, 2 triad, 3 wedge, 4 ring, 5 column
enum FORM_NONE   = 1 << 0;
enum FORM_PAIR   = 1 << 1;
enum FORM_TRIAD  = 1 << 2;
enum FORM_WEDGE  = 1 << 3;
enum FORM_RING   = 1 << 4;
enum FORM_COLUMN = 1 << 5;

// terrain class = the CONPLAN verb the layout answers to
enum CLASS_OPEN     = 0; // deploy wide: anything is legal
enum CLASS_LINEAR   = 1; // hold the axis: column and pair only
enum CLASS_CIRCULAR = 2; // seal the annulus: ring and triad, never a column
enum CLASS_ENCLOSED = 3; // breach the work: wedge and triad, never a ring

// Which verb each of the 64 archetypes answers to. Index is LAYOUTS[x].code.
private immutable ubyte[64] LAYOUT_CLASS = [
    CLASS_OPEN,     // 00 OPEN_FIELD
    CLASS_LINEAR,   // 01 CORRIDOR
    CLASS_CIRCULAR, // 02 RING
    CLASS_ENCLOSED, // 03 CHAMBER
    CLASS_LINEAR,   // 04 RIDGELINE
    CLASS_LINEAR,   // 05 RAVINE
    CLASS_OPEN,     // 06 YARD
    CLASS_OPEN,     // 07 MARSH
    CLASS_CIRCULAR, // 08 SPIRAL
    CLASS_CIRCULAR, // 09 HONEYCOMB
    CLASS_ENCLOSED, // 10 STACK
    CLASS_CIRCULAR, // 11 FUNNEL
    CLASS_LINEAR,   // 12 SWITCHBACK
    CLASS_OPEN,     // 13 DELTA
    CLASS_CIRCULAR, // 14 CRATER
    CLASS_OPEN,     // 15 ARCHIPELAGO
    CLASS_LINEAR,   // 16 PIPE
    CLASS_ENCLOSED, // 17 GALLERY
    CLASS_ENCLOSED, // 18 NEST
    CLASS_LINEAR,   // 19 FAULT
    CLASS_OPEN,     // 20 TERRACE
    CLASS_ENCLOSED, // 21 MAZE
    CLASS_CIRCULAR, // 22 BOWL
    CLASS_LINEAR,   // 23 SPINE
    CLASS_CIRCULAR, // 24 CISTERN
    CLASS_OPEN,     // 25 VENT_FIELD
    CLASS_LINEAR,   // 26 SWITCH
    CLASS_LINEAR,   // 27 CUT
    CLASS_ENCLOSED, // 28 HOLD
    CLASS_ENCLOSED, // 29 KILN
    CLASS_OPEN,     // 30 FARM
    CLASS_CIRCULAR, // 31 ORIFICE
    CLASS_CIRCULAR, // 32 ANNULUS
    CLASS_LINEAR,   // 33 BRAID
    CLASS_LINEAR,   // 34 CANYON
    CLASS_LINEAR,   // 35 CLEFT
    CLASS_ENCLOSED, // 36 COLONNADE
    CLASS_OPEN,     // 37 CONCOURSE
    CLASS_LINEAR,   // 38 CULVERT
    CLASS_LINEAR,   // 39 DIKE
    CLASS_LINEAR,   // 40 ESKER
    CLASS_LINEAR,   // 41 FISSURE
    CLASS_OPEN,     // 42 FORD
    CLASS_CIRCULAR, // 43 GROTTO
    CLASS_LINEAR,   // 44 GULCH
    CLASS_OPEN,     // 45 HARBOR
    CLASS_OPEN,     // 46 KNOLL
    CLASS_CIRCULAR, // 47 LAGOON
    CLASS_LINEAR,   // 48 MEANDER
    CLASS_OPEN,     // 49 MESA
    CLASS_OPEN,     // 50 MORAINE
    CLASS_CIRCULAR, // 51 OXBOW
    CLASS_LINEAR,   // 52 PASS
    CLASS_ENCLOSED, // 53 QUARRY
    CLASS_OPEN,     // 54 REEF_FLAT
    CLASS_OPEN,     // 55 SADDLE
    CLASS_LINEAR,   // 56 SCARP
    CLASS_LINEAR,   // 57 SLUICE
    CLASS_LINEAR,   // 58 SPIT
    CLASS_OPEN,     // 59 TALUS
    CLASS_LINEAR,   // 60 THALWEG
    CLASS_LINEAR,   // 61 WADI
    CLASS_LINEAR,   // 62 WEIR
    CLASS_OPEN,     // 63 EYOT
];

private ubyte classMask(uint cls) pure nothrow @nogc @safe {
    if (cls == CLASS_LINEAR)   return FORM_NONE | FORM_PAIR | FORM_COLUMN;
    if (cls == CLASS_CIRCULAR) return FORM_NONE | FORM_PAIR | FORM_TRIAD | FORM_RING;
    if (cls == CLASS_ENCLOSED) return FORM_NONE | FORM_TRIAD | FORM_WEDGE;
    return FORM_NONE | FORM_PAIR | FORM_TRIAD | FORM_WEDGE | FORM_RING | FORM_COLUMN;
}

// CTFE: the compiler folds the 64 masks into rodata before the wasm is emitted.
private ubyte[64] buildMasks() pure nothrow @nogc @safe {
    ubyte[64] m;
    foreach (i; 0 .. 64) m[i] = classMask(LAYOUT_CLASS[i]);
    return m;
}
private static immutable ubyte[64] FORM_MASK = buildMasks();

extern(C) export uint conplan_layout_class(uint layout) {
    if (layout > 63) return CLASS_OPEN;
    return LAYOUT_CLASS[layout];
}

extern(C) export uint conplan_formation_ok(uint wave, uint layout, uint form) {
    if (form > 5) return 0;
    if (wave < 3 && form != 0) return 0;      // no doctrine before the third wave
    if (form == 0) return 1;
    immutable ubyte mask = layout > 63 ? cast(ubyte)0x3F : FORM_MASK[layout];
    return (mask & (1u << form)) != 0 ? 1 : 0;
}

extern(C) export uint conplan_max_form(uint wave) {
    if (wave < 3) return 0;
    if (wave < 6) return 2;
    if (wave < 10) return 4;
    return 5;
}

extern(C) export uint conplan_squad_cap(uint wave, uint layout) {
    uint cap = 1 + wave / 3;
    if (cap > 8) cap = 8;
    immutable uint cls = conplan_layout_class(layout);
    if (cls == CLASS_LINEAR && cap > 4) cap = 4;    // an axis cannot hold a full drop
    if (cls == CLASS_ENCLOSED && cap > 5) cap = 5;  // a work is a doorway
    if (cls == CLASS_CIRCULAR && cap > 6) cap = 6;  // a ring seals with six
    if (cap < 1) cap = 1;
    return cap;
}

// The formation a legal squad should default to in this layout. 0 = none.
extern(C) export uint conplan_preferred_form(uint wave, uint layout) {
    if (wave < 3) return 0;
    immutable uint cls = conplan_layout_class(layout);
    if (cls == CLASS_LINEAR)   return 5; // column
    if (cls == CLASS_CIRCULAR) return 4; // ring
    if (cls == CLASS_ENCLOSED) return 3; // wedge
    return 2;                            // triad
}
