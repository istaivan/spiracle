// V-scan — targeting proficiency to scan radius.
//
// WHY ASSEMBLYSCRIPT: the HUD number the player sees when they press [V].
// Typed integers, no GC pause on the scan tick. JS twin in polyglot.js.

export function vscan_range(proficiency: i32): i32 {
  // 20% proficiency → 80m; 100% → 160m
  let p = proficiency;
  if (p < 0) p = 0;
  if (p > 100) p = 100;
  return 80 + ((p * 80) / 100);
}

export function vscan_vent_mult(scanned: i32): i32 {
  // Scanned vents take 400% kinetic. Unscanned: 100.
  return scanned != 0 ? 400 : 100;
}

export function vscan_pulse_ms(proficiency: i32): i32 {
  let p = proficiency;
  if (p < 0) p = 0;
  if (p > 100) p = 100;
  return 1500 - ((p * 500) / 100);
}

// Decrypt bar step (percent per tap). Thin air and low proficiency slow the breach.
export function radio_decrypt_step(oxygen: i32, proficiency: i32): i32 {
  let o = oxygen;
  if (o < 0) o = 0;
  if (o > 100) o = 100;
  let p = proficiency;
  if (p < 0) p = 0;
  if (p > 100) p = 100;
  return 4 + ((o * 6) / 100) + ((p * 4) / 100);
}

export function radio_range(oxygen: i32): i32 {
  let o = oxygen;
  if (o < 0) o = 0;
  if (o > 100) o = 100;
  return 40 + ((o * 80) / 100);
}

// --- v5.52: the radio is the briefing, not flavour ---------------------------
// Until a signal is decrypted, a theatre's HMBTs are UNIDENTIFIED. One
// successful intercept buys the genus; two buy the full binomial. The Go
// namer is withheld behind this number.
export function radio_intel_level(decrypts: i32): i32 {
  if (decrypts <= 0) return 0;
  if (decrypts == 1) return 1;
  return 2;
}

// How many characters of a withheld name survive the interference.
export function radio_redact_span(intel: i32, len: i32): i32 {
  if (intel >= 2) return 0;
  if (len <= 0) return 0;
  if (intel == 1) return len / 2;
  return len;
}
