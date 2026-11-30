//! Swarm LOD — which HMBT runs full AI this frame.
//!
//! WHY ZIG: wasm32-freestanding, no allocator, wrapping integer distance.
//! Twin of live/HmbtSpatial.js shouldFullUpdate. If this module is absent
//! the JS spatial hash still answers.

export fn swarm_should_full(dx: i32, dz: i32, is_boss: u32, frame: u32) u32 {
    if (is_boss != 0) return 1;
    const d2: i64 = @as(i64, dx) * @as(i64, dx) + @as(i64, dz) * @as(i64, dz);
    if (d2 < 120 * 120) return 1;
    if (d2 < 220 * 220) return if (frame % 2 == 0) 1 else 0;
    if (d2 < 350 * 350) return if (frame % 3 == 0) 1 else 0;
    return if (frame % 5 == 0) 1 else 0;
}

export fn swarm_cell(x: i32, cell: u32) i32 {
    const c: i32 = @intCast(if (cell == 0) 80 else cell);
    if (x >= 0) return @divTrunc(x, c);
    return @divTrunc(x - (c - 1), c);
}

export fn swarm_full_ai_dist() u32 {
    return 120;
}

export fn swarm_cell_size() u32 {
    return 80;
}
