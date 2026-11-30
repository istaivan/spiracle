/* Quake SPR — IDSP v1, id's actual on-disk sprite layout.
   Not Half-Life's HLSP. A sprite is a header, a frame table, and palette
   indices; the palette itself is a separate lump, exactly as id shipped
   gfx/palette.lmp. That separation is why this format can carry a Spiracle
   ramp instead of Quake's browns, and why the decoder takes two files.

     header 36 bytes
       "IDSP" | version i32=1 | type i32 | boundingradius f32
       maxwidth i32 | maxheight i32 | numframes i32 | beamlength f32 | synctype i32
     frame (group 0 = single)
       group i32 | origin[2] i32 | width i32 | height i32 | w*h index bytes

   Index 0 is the key colour and decodes transparent, the way Quake treats 255.
   The PNG twin beside the file answers if any of this throws. */
(function (root) {
  function decodeSPR(buf, palette) {
    var bytes = buf instanceof Uint8Array
      ? buf
      : new Uint8Array(buf instanceof ArrayBuffer ? buf : buf.buffer);
    if (bytes.length < 36) throw new Error("SPR too short");
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (!(bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x53 && bytes[3] === 0x50)) {
      throw new Error("not IDSP");
    }
    var version = dv.getInt32(4, true);
    if (version !== 1) throw new Error("SPR version " + version + " (want 1)");

    var sprite = {
      type: dv.getInt32(8, true),
      boundingRadius: dv.getFloat32(12, true),
      maxWidth: dv.getInt32(16, true),
      maxHeight: dv.getInt32(20, true),
      numFrames: dv.getInt32(24, true),
      beamLength: dv.getFloat32(28, true),
      syncType: dv.getInt32(32, true),
      frames: [],
    };

    var off = 36;
    for (var f = 0; f < sprite.numFrames; f++) {
      if (off + 4 > bytes.length) break;
      var group = dv.getInt32(off, true);
      off += 4;
      // A grouped frame carries an interval table before its subframes. This
      // game only authors single frames; read the count and take the first.
      var subframes = 1;
      if (group !== 0) {
        subframes = dv.getInt32(off, true);
        off += 4 + 4 * subframes; // count + interval floats
      }
      if (off + 16 > bytes.length) break;
      var originX = dv.getInt32(off, true);
      var originY = dv.getInt32(off + 4, true);
      var w = dv.getInt32(off + 8, true);
      var h = dv.getInt32(off + 12, true);
      off += 16;
      if (w <= 0 || h <= 0 || off + w * h > bytes.length) break;
      sprite.frames.push({
        originX: originX, originY: originY, width: w, height: h,
        indices: bytes.subarray(off, off + w * h),
      });
      off += w * h;
      // Remaining subframes of a group share the layout; skip them.
      for (var s = 1; s < subframes && off + 16 <= bytes.length; s++) {
        var sw = dv.getInt32(off + 8, true);
        var sh = dv.getInt32(off + 12, true);
        off += 16 + Math.max(0, sw * sh);
      }
    }
    if (!sprite.frames.length) throw new Error("SPR has no readable frame");

    if (palette) sprite.rgba = paintSPR(sprite, palette, 0);
    return sprite;
  }

  /* A palette.lmp is 768 raw bytes: 256 RGB triples, no header. */
  function decodePAL(buf) {
    var bytes = buf instanceof Uint8Array
      ? buf
      : new Uint8Array(buf instanceof ArrayBuffer ? buf : buf.buffer);
    if (bytes.length < 768) throw new Error("palette lump is " + bytes.length + " bytes (want 768)");
    return bytes.subarray(0, 768);
  }

  function paintSPR(sprite, palette, frameIndex) {
    var fr = sprite.frames[frameIndex | 0] || sprite.frames[0];
    var n = fr.width * fr.height;
    var out = new Uint8ClampedArray(n * 4);
    for (var i = 0; i < n; i++) {
      var idx = fr.indices[i];
      var p = idx * 3;
      out[i * 4] = palette[p];
      out[i * 4 + 1] = palette[p + 1];
      out[i * 4 + 2] = palette[p + 2];
      out[i * 4 + 3] = idx === 0 ? 0 : 255;
    }
    return { width: fr.width, height: fr.height, rgba: out };
  }

  root.decodeSPR = decodeSPR;
  root.decodePAL = decodePAL;
  root.paintSPR = paintSPR;
})(typeof window !== "undefined" ? window : globalThis);
