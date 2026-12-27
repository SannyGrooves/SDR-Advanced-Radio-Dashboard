# reference/

A frozen copy of the project whose radio code is reused in [`app/`](../app/). It is here to compare against, for
example when a compatibility check fails. **Do not edit these files, and do not load them from the app.** Only the
checks in `app/test/` read them: they compare the USB commands of the app with those of this copy.

| Folder | Source | Commit | Copied |
|---|---|---|---|
| `sdr-radio-dashboard/` | https://github.com/SannyGrooves/sdr-radio-dashboard (`main`) | `5e24a4dd8ee58b9640a86758bc145daf42f67e19` | 27 December 2026 |

The `.git` folder is left out; everything else is byte for byte the same. Check it with:

```bash
git clone https://github.com/SannyGrooves/sdr-radio-dashboard /tmp/source
git -C /tmp/source checkout 5e24a4dd8ee58b9640a86758bc145daf42f67e19
diff -r --exclude=.git /tmp/source reference/sdr-radio-dashboard && echo identical
```
