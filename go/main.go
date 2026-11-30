// Entomology namer hash — TinyGo wasm.
//
// WHY GO: the taxa catalog is a roster of names. A language whose culture is
// tables of people and places is the right clerk for binomial hashes.
// Twin of live/polyglot.js namerHash. uint32 multiply wraps; do not cast
// the mix constants through int32 (they do not fit).
package main

//export namer_hash
func namer_hash(seed uint32, a uint32, b uint32) uint32 {
	h := seed ^ 0x9e3779b9
	h = (h ^ a) * 0x85ebca6b
	h = (h ^ b) * 0xc2b2ae35
	h ^= h >> 15
	return h
}

//export namer_pick
func namer_pick(seed uint32, count uint32) uint32 {
	if count == 0 {
		return 0
	}
	return namer_hash(seed, 1, count) % count
}

//export namer_structure
func namer_structure(seed uint32) uint32 {
	return namer_hash(seed, 6, 7) % 7
}

func main() {}
