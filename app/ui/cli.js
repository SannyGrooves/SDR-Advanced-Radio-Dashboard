/* cli.js - the command line in the browser, for a radio on a Raspberry Pi. The server (pi/sdr-pi.py) carries out the
 * commands: only radio commands, never those of the system. The same commands work over SSH with server-cli.sh. */
import { RTL } from './receiver.js';
import { h, button, note } from './ui.js';
import { t } from './i18n.js';

const MAX_LINES = 400, old = [];
let at = 0;
export async function command(line) {
  const r = await fetch('api/command', { method: 'POST', headers: { 'X-SDR': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ id: RTL.id, line }) });
  if (r.status === 401) location.reload();
  return r.json();
}
export async function logout() {
  try { await fetch('api/logout', { method: 'POST', headers: { 'X-SDR': '1' } }); } finally { location.reload(); }
}
export function cliPanel() {
  const out = h('pre', { role: 'log', tabIndex: 0, 'data-out': 'cli', 'aria-label': t('p_cli') });
  const inp = h('input', { type: 'text', maxLength: 200, 'aria-label': t('cliInput'), 'data-ctl': 'cliInput', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, enterKeyHint: 'send' });
  const add = (tag, s) => { out.append(h(tag, s + '\n')); while (out.childNodes.length > MAX_LINES) out.firstChild.remove(); out.scrollTop = out.scrollHeight; };
  const send = async () => {
    const line = inp.value.trim(); if (!line) return;
    inp.value = ''; if (old.at(-1) !== line) old.push(line); at = old.length; add('b', '> ' + line);
    try { const r = await command(line); if (r.error) add('i', r.error); else if (r.text) add('span', r.text); } catch (e) { add('i', t('cliFailed')); }
  };
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') send();
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(0, Math.min(old.length, at + (e.key === 'ArrowUp' ? -1 : 1))); inp.value = old[at] || ''; }
  });
  return h('div.cli', out, h('div.row', inp, button('cliSend', t('cliSend'), send, { cls: '.primary' })), note(t('cliNote')));
}
