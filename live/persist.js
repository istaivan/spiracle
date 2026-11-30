(function (w) {
  var KEYS = { spiracle_scores: 'scores.json', 'spi:steam-achs': 'steam.json' };
  var cache = {};
  var hydrating = false;
  function desk() { return w.spiDesktop || null; }
  function persistGet(k) {
    if (Object.prototype.hasOwnProperty.call(cache, k)) return cache[k];
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function persistSet(k, v) {
    var s = String(v); cache[k] = s;
    try { localStorage.setItem(k, s); } catch (e) {}
    var d = desk();
    if (d && !hydrating) d.save(KEYS[k] || (k + '.json'), s).catch(function () {});
  }
  function persistRemove(k) {
    delete cache[k];
    try { localStorage.removeItem(k); } catch (e) {}
    var d = desk();
    if (d) d.save(KEYS[k] || (k + '.json'), 'null').catch(function () {});
  }
  var origGet = localStorage.getItem.bind(localStorage);
  var origSet = localStorage.setItem.bind(localStorage);
  var origRm = localStorage.removeItem.bind(localStorage);
  localStorage.getItem = function (k) { return KEYS[k] ? persistGet(k) : origGet(k); };
  localStorage.setItem = function (k, v) { if (KEYS[k]) persistSet(k, v); else origSet(k, v); };
  localStorage.removeItem = function (k) { if (KEYS[k]) persistRemove(k); else origRm(k); };
  w.spiPersistReady = (function () {
    var d = desk();
    if (!d) return Promise.resolve();
    hydrating = true;
    var chain = Promise.resolve();
    Object.keys(KEYS).forEach(function (k) {
      chain = chain.then(function () {
        return d.load(KEYS[k]).then(function (raw) {
          if (raw == null || raw === 'null') return;
          cache[k] = raw; try { origSet(k, raw); } catch (e) {}
        });
      });
    });
    return chain.then(function () { hydrating = false; });
  })();
})(window);
