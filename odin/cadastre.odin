// The cadastre — which of 72 theatres a coordinate falls in, and the
// oxygen law that theatre breathes under.
//
// WHY ODIN: a land register is what a cadastre is. 9×8 of 3000m, origin
// chosen so the original city stays at (0,0). Twin: ExodusCatalog.sectorIndex.
//
// v5.52: the register now also holds the BELT LAW. Eight belts of nine
// theatres. The belt sets the partial pressure the suit has to work
// against; the column trims it (the spine of each belt is richer than its
// flanks). Everything downstream — the millioxygen tick, TRACHEAL STATUS,
// the warp brief — reads its number from here.
package cadastre

CELL :: 3000
COLS :: 9
ROWS :: 8
X_MIN :: -13500
Z_MIN :: -10500

@(export)
sector_col :: proc "c" (x: i32) -> i32 {
    c := (x - X_MIN) / CELL
    if c < 0 { return 0 }
    if c >= COLS { return COLS - 1 }
    return c
}

@(export)
sector_row :: proc "c" (z: i32) -> i32 {
    r := (z - Z_MIN) / CELL
    if r < 0 { return 0 }
    if r >= ROWS { return ROWS - 1 }
    return r
}

@(export)
sector_index :: proc "c" (x: i32, z: i32) -> i32 {
    return sector_row(z) * COLS + sector_col(x)
}

@(export)
sector_count :: proc "c" () -> i32 {
    return COLS * ROWS
}

// Which belt a theatre index belongs to. 0 frost .. 7 hive.
@(export)
theatre_belt :: proc "c" (index: i32) -> i32 {
    i := index
    if i < 0 { i = 0 }
    if i > 71 { i = 71 }
    return i / COLS
}

// Partial pressure of the theatre, ×100 of nominal.
// Belt sets the law; column trims it. The original nine live in belt 3.
@(export)
theatre_o2_x100 :: proc "c" (index: i32) -> i32 {
    i := index
    if i < 0 { i = 0 }
    if i > 71 { i = 71 }
    row := i / COLS
    col := i % COLS

    base: i32 = 100
    switch row {
    case 0: base = 82  // FROST     — thin, freezing, nothing to breathe
    case 1: base = 90  // ASH       — particulate load, filters clog
    case 2: base = 96  // GLASS     — dry and clear, near nominal
    case 3: base = 100 // CORDON    — the original nine, the reference lung
    case 4: base = 94  // FUNGAL    — spore load displaces air
    case 5: base = 88  // HEMOLYMPH — wet, heavy, warm
    case 6: base = 84  // TRACHEAL  — you are inside the lung, not beside it
    case 7: base = 80  // HIVE      — the deepest ventilation, the worst air
    }

    // The spine of a belt is richer than its flanks.
    trim: i32 = 0
    switch col {
    case 0: trim = -4
    case 1: trim = -2
    case 2: trim =  0
    case 3: trim =  2
    case 4: trim =  4
    case 5: trim =  2
    case 6: trim =  0
    case 7: trim = -2
    case 8: trim = -4
    }
    return base + trim
}

// Drain multiplier ×100. Thin air makes the suit work harder, so this is
// the reciprocal of the partial pressure. Nominal spine → 96. Frost flank → 128.
@(export)
belt_drain_x100 :: proc "c" (index: i32) -> i32 {
    o2 := theatre_o2_x100(index)
    if o2 < 40 { o2 = 40 }
    return (10000 + o2 / 2) / o2
}

// Is a theatre survivable without a recycler at all? The two worst belts
// are not. The overmap brief uses this before it offers a warp.
@(export)
belt_needs_recycler :: proc "c" (index: i32) -> i32 {
    if theatre_o2_x100(index) < 86 { return 1 }
    return 0
}
