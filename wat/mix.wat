;; THE MIX — wrapping chunk hash, hand-written WebAssembly.
;;
;; WHY WAT: i32.mul IS wrapping multiply. There is no other kind. The C kernel,
;; the JS twin, Zig, Rust and Go all spell this hash; this file is the
;; reference they are checked against. Assembled, never compiled.
(module
  (func $mix (param $seed i32) (param $a i32) (param $b i32) (result i32)
    (local $h i32)
    (local.set $h (i32.xor (local.get $seed) (i32.const 0x9e3779b9)))
    (local.set $h
      (i32.mul
        (i32.xor (local.get $h) (local.get $a))
        (i32.const 0x85ebca6b)))
    (local.set $h
      (i32.mul
        (i32.xor (local.get $h) (local.get $b))
        (i32.const 0xc2b2ae35)))
    (i32.xor (local.get $h) (i32.shr_u (local.get $h) (i32.const 15)))
  )
  (export "spiracle_mix" (func $mix))
  (func $chunk (param $cx i32) (param $cz i32) (param $seed i32) (result i32)
    (call $mix (local.get $seed) (local.get $cx) (local.get $cz))
  )
  (export "spiracle_chunk_hash" (func $chunk))
  ;; Which of `count` catalog eggs is this session's marked doctrine.
  (func $egg_slot (param $seed i32) (param $id i32) (param $count i32) (result i32)
    (local $h i32)
    (if (i32.eqz (local.get $count)) (then (return (i32.const 0))))
    (local.set $h (call $mix (local.get $seed) (local.get $id) (i32.const 48)))
    (i32.rem_u (local.get $h) (local.get $count))
  )
  (export "spiracle_egg_slot" (func $egg_slot))
)
