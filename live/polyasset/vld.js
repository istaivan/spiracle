/* VLD — Voice Ledger. The Ledger family (TLD tiles, GLD grains, SLD cells)
   applied to phrases: one dictionary of words, one index sequence per line,
   and each line bound to the faction that says it and the event that fires it.

   Radio chatter has a tiny vocabulary and a huge line count, so this is where
   the win is: 492 lines of Spiracle chatter is 686 unique tokens.

     "VLD1" | factions | events | vocab | records
     each table: u32 count, then u16 len + UTF-8 bytes
     each record: u8 faction, u8 event, u16 tokenCount, u16 tokens[]

   Spec: D:\DPS Polyasset UE5 Tool\specs\VLD.md
   Twin: <stem>.voice.json — always emitted, because the page must still speak
   if this decoder never loads. */
(function (root) {
  function decodeVLD(buf) {
    var bytes = buf instanceof Uint8Array
      ? buf
      : new Uint8Array(buf instanceof ArrayBuffer ? buf : buf.buffer);
    if (bytes.length < 8) throw new Error("VLD too short");
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // VLD1 records are (faction, event, tokens); VLD2 inserts a band byte.
    var v1 = bytes[0] === 0x56 && bytes[1] === 0x4c && bytes[2] === 0x44 && bytes[3] === 0x31;
    var v2 = bytes[0] === 0x56 && bytes[1] === 0x4c && bytes[2] === 0x44 && bytes[3] === 0x32;
    if (!v1 && !v2) throw new Error("not VLD1 or VLD2");
    var hasBand = v2;
    var dec = new TextDecoder("utf-8");
    var off = 4;

    function table() {
      if (off + 4 > bytes.length) throw new Error("VLD truncated table");
      var n = dv.getUint32(off, true); off += 4;
      var out = new Array(n);
      for (var i = 0; i < n; i++) {
        if (off + 2 > bytes.length) throw new Error("VLD truncated entry");
        var len = dv.getUint16(off, true); off += 2;
        if (off + len > bytes.length) throw new Error("VLD truncated string");
        out[i] = dec.decode(bytes.subarray(off, off + len));
        off += len;
      }
      return out;
    }

    var factions = table();
    var events = table();
    var vocab = table();

    if (off + 4 > bytes.length) throw new Error("VLD has no record count");
    var count = dv.getUint32(off, true); off += 4;

    var byEvent = Object.create(null);
    var lines = new Array(count);
    var recHead = hasBand ? 5 : 4;
    for (var r = 0; r < count; r++) {
      if (off + recHead > bytes.length) throw new Error("VLD truncated record");
      var fi = bytes[off], ei = bytes[off + 1];
      var band = hasBand ? bytes[off + 2] : 0;
      var tc = dv.getUint16(off + (hasBand ? 3 : 2), true);
      off += recHead;
      if (off + tc * 2 > bytes.length) throw new Error("VLD truncated tokens");
      var words = new Array(tc);
      for (var t = 0; t < tc; t++) {
        words[t] = vocab[dv.getUint16(off + t * 2, true)] || "";
      }
      off += tc * 2;
      var rec = {
        faction: factions[fi] || "COMMAND",
        event: events[ei] || "",
        band: band,
        text: words.join(" "),
      };
      lines[r] = rec;
      (byEvent[rec.event] || (byEvent[rec.event] = [])).push(rec);
    }
    return { factions: factions, events: events, vocab: vocab, lines: lines, byEvent: byEvent };
  }

  /* Build the same shape from the JSON twin, so callers have one API. */
  function adoptVoiceJson(obj) {
    var byEvent = Object.create(null);
    var lines = (obj && obj.lines ? obj.lines : []).map(function (l) {
      var rec = { faction: l.f, event: l.e, band: l.b || 0, text: l.t };
      (byEvent[rec.event] || (byEvent[rec.event] = [])).push(rec);
      return rec;
    });
    return {
      factions: (obj && obj.factions) || [],
      events: (obj && obj.events) || [],
      vocab: [],
      lines: lines,
      byEvent: byEvent,
    };
  }

  root.decodeVLD = decodeVLD;
  root.adoptVoiceJson = adoptVoiceJson;
})(typeof window !== "undefined" ? window : globalThis);
