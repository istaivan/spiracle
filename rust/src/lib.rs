//! The chitin ledger.
//!
//! WHY RUST: wrapping arithmetic is opt-in (`wrapping_mul`), so a harvest
//! total that would silently overflow in C is a compile-time decision here.
//! The JS twin in `live/polyglot.js` is the reference if this module is late.
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn chitin_reward(is_elite: u32, is_boss: u32) -> u32 {
    if is_boss != 0 {
        2500
    } else if is_elite != 0 {
        50
    } else {
        10
    }
}

#[wasm_bindgen]
pub fn mastery_stars(chitin: u32, stage: u32, wave: u32, win: u32) -> u32 {
    if win != 0 {
        return 3;
    }
    if chitin >= 8000 || (stage >= 3 && chitin >= 3000) {
        return 3;
    }
    if chitin >= 2000 || stage >= 2 || wave >= 5 {
        return 2;
    }
    1
}

#[wasm_bindgen]
pub fn harvest_total(base: u32, flakes: u32, mult_x100: u32) -> u32 {
    base.wrapping_add(flakes.wrapping_mul(mult_x100) / 100)
}

/// Gland multiplier: each stacked gland is +8%, cap 250%.
#[wasm_bindgen]
pub fn gland_mult_x100(glands: u32) -> u32 {
    let m = 100u32.saturating_add(glands.saturating_mul(8));
    if m > 250 { 250 } else { m }
}
