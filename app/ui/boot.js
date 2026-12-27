/* boot.js - a classic script: it runs also where modules do not (opened as a file, an old browser), so that the page never
 * stays empty. main.js sets window.sdrStarted. */
(function () {
  'use strict';
  var T = window.APP_TEXT ? window.APP_TEXT.ui : {};
  function say(title, text, cmd) {
    var b = document.getElementById('boot'); if (!b) return; b.textContent = ''; b.hidden = false;
    [['h1', title], ['p', text], cmd && ['pre', cmd]].forEach(function (x) { if (!x) return; var e = document.createElement(x[0]); e.textContent = x[1]; b.appendChild(e); });
  }
  window.bootFailed = function (e) { if (!window.bootRefused) say(T.bootFailed, T.bootFailed_text, String(e && e.message || e)); };
  if (location.protocol === 'file:') { window.bootRefused = true; say(T.usb_file, T.usb_file_text, 'python3 app/tools/sdr-server.py --open'); return; }
  if (!('noModule' in document.createElement('script')) || typeof Worker === 'undefined') { window.bootRefused = true; say(T.bootOld, T.bootOld_text); return; }
  setTimeout(function () { if (!window.sdrStarted) window.bootFailed('timeout'); }, 15000);
})();
