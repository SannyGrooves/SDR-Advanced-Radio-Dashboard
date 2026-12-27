# Bug report

Bugs that were found while building and checking the app. "Part" is the part of phase 1. Open bugs also stand in [Todo.md](Todo.md).

Honest note about the order: the parts were written close together, and the checks ran on the whole afterwards. Bugs 1 to 5 were found and fixed before the parts were committed, so they have no commit of their own.

| Id | Part | Symptom | Cause | Fix | Test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| <a id="bug-1"></a>BUG-1 | 1 | In a browser without Web Workers, "Deze browser is te oud" was replaced by a general failure | `main.js` started anyway, failed, and wrote its own message over the first | `boot.js` sets `bootRefused`, and `main.js` then does not start | browser: "without Web Workers: a message instead of an empty screen" | Fixed |
| <a id="bug-2"></a>BUG-2 | 1 | On a phone, opening the controls pushed the tabs off the screen | The middle column could not become smaller than its content (`min-height`) | `min-height: 0` on `#center` | layout: "390 px" | Fixed |
| <a id="bug-3"></a>BUG-3 | 2 | With strong stations filling the view, the noise floor stood too high and the picture was too dark | The automatic level took the median of the view as noise | It takes the 20th percentile | screens: "3D: draws the signals"; seen in screenshots | Fixed |
| <a id="bug-4"></a>BUG-4 | 2 | At 768 and 1280 px, parts of the bar below the waterfall and some buttons were cut off | Fixed widths that did not follow the open panels | Container queries hide the least important buttons first. The state of going back moved to a bar above the picture | layout: "768 px" and "1280 px" | Fixed |
| <a id="bug-5"></a>BUG-5 | 2 | Zooming right after a large jump in frequency showed the old place | The zoom kept the old centre until the source had moved | The zoom uses the tuned frequency when that is outside the view | screens: "3D: draws the signals, and a click still tunes to the right frequency" | Fixed |
| <a id="bug-6"></a>BUG-6 | 1 | In Firefox, `index.html` opened as a file gave a dead screen without an explanation | Firefox does run modules from a file, so `main.js` hid the explanation of `boot.js`. Chromium refuses the modules, which hid the bug there | A page opened as a file also sets `bootRefused` | browser: "opened as a file: explains how to start" (failed in Firefox before the fix) | Fixed |
| <a id="bug-7"></a>BUG-7 | 5 | At 768 px the label "Ruimteweer" was cut off | The rail was 66 px wide, which is too narrow for the fonts on other computers | The rail is 74 px wide | layout: "768 px", "long texts", "turning the screen" (failed on GitHub before the fix) | Fixed |
| <a id="bug-8"></a>BUG-8 | 1 | A key pressed right after typing a frequency was sometimes lost. It failed now and then on GitHub, in three browsers | The browser moves the focus away from a closed window only at the next picture. Until then the app thought the user was typing in the frequency field | Keys from a closed window count as keys for the page | layout: "a key right after the frequency entry closes is not lost" (failed before the fix) | Fixed |
| <a id="bug-9"></a>BUG-9 | 1 | On a slow computer a screen that opened for the first time was empty for a moment, and "Autoscan" could be clicked without a dongle | A new screen got its content and its disabled controls only at the next picture | A screen is filled at once when it opens | screens: "a screen is filled as soon as it opens" (failed before the fix) | Fixed |
| <a id="bug-10"></a>BUG-10 | 2 | With a wide screen such as Satellieten open, the status line stopped in the middle of a word | The line was cut off at the edge, and the layout check did not look at it | A part that does not fit is left out as a whole. The check now includes the status line | layout: "768 px" (failed before the fix) | Fixed |

## Mistakes in the checks

Some failures were caused by the check and not by the app. They were corrected without making the check easier.

| Check | What was wrong | Correction |
| --- | --- | --- |
| Every control works | The list of controls was read once. A control that replaces a list removed others before their turn | The check looks again after every click |
| Every setting sends the same commands as SOURCE | On a busy computer both programs lower the sample rate by themselves, not always at the same moment | The check runs alone |
| The same check, for tuning | The check gave SOURCE a frequency in Hz, but SOURCE tunes in kHz, so it refused | The check converts the value |
| Settings arrive in the dongle | The expected gain did not take into account that the driver goes up to one step (4 dB) above the wanted value, as SOURCE does | The expectation follows the steps of the driver |
| Sound in Firefox | A computer without a sound card gives Firefox no sound clock | GitHub Actions gets a virtual sound card |
| Tab reaches the controls | The check started halfway the page, and Firefox does not come back to the page after the last control | The check starts at the top |
