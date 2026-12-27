#!/usr/bin/env python3
"""sdr-pi.py - the radio service for a Raspberry Pi or another Debian computer without a screen.

It reads the RTL-SDR with rtl_tcp (Debian package rtl-sdr) and shares it over the network:
 - the dashboard (app/) over https, after a login;
 - the raw signal of the dongle as one long answer to every browser, which does the filtering, sound and pictures;
 - one set of radio commands, for the dashboard, its command line and server-cli.sh.

  sdr-pi.py --app FOLDER [--data FOLDER] [--socket FILE] [--port N] ...     the service (systemd starts it)
  sdr-pi.py --cli [--socket FILE] [command ...]                             the command line, used by server-cli.sh

Python 3.9 or newer, standard library only. rtl_tcp listens on this computer only and has one client: this service.
"""
import argparse
import collections
import hashlib
import hmac
import http.cookies
import json
import os
import posixpath
import queue
import re
import secrets
import shutil
import socket
import socketserver
import ssl
import struct
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

FMIN, FMAX = 10_000, 3_000_000_000
# the same modes, widths and gains as app/ui/state.js and app/js/source-rtl.js
WIDTH = {'lsb': (200, 5000, 2400), 'usb': (200, 5000, 2400), 'cw': (50, 2400, 500), 'cwr': (50, 2400, 500),
         'am': (1600, 24000, 6000), 'fm': (4000, 24000, 12000), 'wfm': (80000, 260000, 180000)}
STEP = {'lsb': 100, 'usb': 100, 'cw': 10, 'cwr': 10, 'am': 5000, 'fm': 12500, 'wfm': 100000}
RATES = (1024000, 1400000, 1800000, 1920000, 2048000, 2400000, 2560000, 2880000, 3200000)
TUNERS = {1: 'E4000', 2: 'FC0012', 3: 'FC0013', 4: 'FC2580', 5: 'R820T/R820T2', 6: 'R828D'}
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
         '.csv': 'text/csv; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8'}
QUEUE_SECONDS = 1.0          # a browser that is further behind misses blocks instead of building up a delay
SETTLE = 0.15                # seconds of signal thrown away after tuning: it is still from the old frequency
SESSION_DAYS = 30
MAX_BODY = 4096
HERE = os.path.dirname(os.path.abspath(__file__))
SOCKET = '/run/sdr-advanced/control.sock'
CONTROL = re.compile(r'[\x00-\x08\x0b-\x1f\x7f-\x9f]')      # no terminal control codes in what the command line prints

LOG = collections.deque(maxlen=200)


def log(text):
    text = CONTROL.sub('?', str(text))
    LOG.append(time.strftime('%Y-%m-%d %H:%M:%S ') + text)
    print(text, flush=True)      # systemd adds the time


def number(text):
    return float(text.replace(',', '.'))


def whole(value, name, low, high):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= value <= high:
        raise ValueError('%s must be from %s to %s' % (name, low, high))
    return round(value)


def show_freq(hz):
    return ('%.6f' % (hz / 1e6)).rstrip('0').rstrip('.') + ' MHz' if hz >= 30e6 else ('%.3f' % (hz / 1e3)).rstrip('0').rstrip('.') + ' kHz'


def parse_freq(text):
    """100.6, 145,5, 7135k, 14.074M; without a unit up to 3000 is MHz, above that kHz (as in the dashboard)"""
    m = re.fullmatch(r'(\d*[.,]?\d+)\s*(khz|mhz|ghz|hz|k|m|g)?', text.lower())
    if not m:
        raise ValueError('not a frequency: ' + text)
    v, unit = number(m[1]), m[2]
    unit = unit[0] if unit else 'm' if v <= 3000 else 'k'
    return whole(v * {'g': 1e9, 'm': 1e6, 'k': 1e3, 'h': 1}[unit], 'the frequency in Hz', FMIN, FMAX)


# ---------------------------------------------------------------- the settings that every device shares
class Radio:
    """The shared settings, the browsers that listen, and the link with rtl_tcp."""
    KEEP = ('f', 'mode', 'width', 'shift', 'sql', 'sqlDb', 'rate', 'gain', 'ppm', 'direct')

    def __init__(self, data, max_clients):
        self.lock = threading.RLock()
        self.file = os.path.join(data, 'radio.json')
        self.max_clients = max_clients
        self.f, self.mode, self.width, self.shift, self.sql, self.sqlDb = 100_000_000, 'wfm', 180000, 0, False, 8
        self.rate, self.gain, self.ppm, self.direct, self.bias = 2048000, None, 0, False, False
        self.center = 0
        self.tuner, self.v4, self.online, self.why = '', False, False, 'starting'
        self.rev, self.by = 1, ''
        self.clients = []
        self.link = None             # the connection with rtl_tcp
        self.skip = 0                # bytes to throw away
        self.save_timer = None
        try:
            with open(self.file) as f:
                old = json.load(f)
            self.apply({k: old[k] for k in self.KEEP if k in old}, 'start')
        except FileNotFoundError:
            pass
        except (OSError, ValueError, TypeError) as e:
            log('settings not read: %s' % e)
        self.center = self.window(self.f)

    def save(self):
        with self.lock:
            self.save_timer = None
            data = {k: getattr(self, k) for k in self.KEEP}
        try:
            with open(self.file + '.tmp', 'w') as f:
                json.dump(data, f)
            os.replace(self.file + '.tmp', self.file)
        except OSError as e:
            log('settings not saved: %s' % e)

    def state(self):
        with self.lock:
            return {k: getattr(self, k) for k in ('f', 'mode', 'width', 'shift', 'sql', 'sqlDb', 'rate', 'gain', 'ppm', 'direct', 'bias',
                                                  'center', 'tuner', 'v4', 'online', 'why', 'rev', 'by')}

    # ------------------------------------------------------------ tuning
    def ranges(self):
        if self.v4:
            return [(500_000, 1_766_000_000)]
        return ([(500_000, 28_800_000)] if self.direct else []) + [(24_000_000, 1_766_000_000)]

    def in_range(self, f):
        return any(a <= f <= b for a, b in self.ranges())

    def window(self, f):
        """where the dongle is tuned: a little beside f, so that the spike in the middle stays out of the filter"""
        half, guard, off = 0.45 * self.rate, max(4000, self.width / 2 + 2000), self.rate / 8
        if self.center and guard <= abs(f - self.center) <= half - self.width / 2 and self.in_range(self.center):
            return self.center
        for c in (f - off, f + off):
            c = round(c / 1000) * 1000
            if self.in_range(c):
                return c
        return f

    def apply(self, new, by=''):
        """changes from a browser, the command line or the saved file; checks everything before it changes anything"""
        if not isinstance(new, dict):
            raise ValueError('settings expected')
        if 'mode' in new and new['mode'] not in tuple(WIDTH):      # a tuple: what comes in may be a list
            raise ValueError('modes: ' + ' '.join(WIDTH))
        with self.lock:
            ok = {}
            for key, v in new.items():
                if key == 'f':
                    v = whole(v, 'the frequency in Hz', FMIN, FMAX)
                elif key == 'center':
                    v = whole(v, 'the middle of the window', FMIN, FMAX)
                elif key == 'mode':
                    pass
                elif key == 'width':
                    a, b, _ = WIDTH[new.get('mode', self.mode)]
                    v = whole(v, 'the width in Hz', a, b)
                elif key == 'shift':
                    v = whole(v, 'the shift in Hz', -500, 500)
                elif key == 'sqlDb':
                    v = whole(v, 'the squelch in dB', 0, 40)
                elif key == 'ppm':
                    v = whole(v, 'ppm', -150, 150)
                elif key == 'rate':
                    if v not in RATES:
                        raise ValueError('sample rates: ' + ' '.join(map(str, RATES)))
                elif key == 'gain':
                    if v is not None and (isinstance(v, bool) or not isinstance(v, (int, float)) or not 0 <= v <= 50):
                        raise ValueError('the gain must be auto or from 0 to 50 dB')
                elif key in ('sql', 'direct', 'bias'):
                    if not isinstance(v, bool):
                        raise ValueError(key + ' is on or off')
                else:
                    raise ValueError('unknown setting: %s' % key)
                ok[key] = v
            if 'mode' in ok and 'width' not in ok and ok['mode'] != self.mode:
                ok['width'], ok['shift'] = WIDTH[ok['mode']][2], 0
            asked = ok.pop('center', None)
            changed = {k for k, v in ok.items() if getattr(self, k) != v}
            for k in changed:
                setattr(self, k, ok[k])
            send = [(name, k) for name, k in (('rate', 'rate'), ('gain', 'gain'), ('ppm', 'ppm'), ('direct', 'direct'), ('bias', 'bias')) if k in changed]
            for name, _ in send:
                self.send(name)
            if self.in_range(self.f):
                c = asked if asked is not None and self.in_range(asked) and abs(self.f - asked) <= self.rate / 2 else self.window(self.f)
                if c != self.center or changed & {'rate', 'direct'}:
                    self.center = c
                    self.send('center')
                    changed.add('center')
            if changed:
                self.rev += 1
                self.by = by
                if not self.save_timer and by != 'start':
                    self.save_timer = threading.Timer(2, self.save)
                    self.save_timer.daemon = True
                    self.save_timer.start()
                self.tell()
            return self.state()

    # ------------------------------------------------------------ rtl_tcp
    def send(self, name):
        if not self.link:
            return
        orders = {'center': [(1, self.center)], 'rate': [(2, self.rate)], 'ppm': [(5, self.ppm)], 'direct': [(9, 2 if self.direct else 0)],
                  'bias': [(14, int(self.bias))], 'gain': [(3, 0)] if self.gain is None else [(3, 1), (4, round(self.gain * 10))]}
        try:
            for code, value in orders[name]:
                self.link.sendall(struct.pack('>BI', code, value & 0xffffffff))
        except OSError as e:
            log('rtl_tcp: %s' % e)
        if name in ('center', 'rate', 'direct', 'ppm'):
            self.skip = int(self.rate * SETTLE) * 2

    def connected(self, link, tuner, v4):
        with self.lock:
            self.link, self.tuner, self.v4 = link, TUNERS.get(tuner, 'unknown tuner') + (' (RTL-SDR Blog V4)' if v4 else ''), v4
            if not self.in_range(self.f):
                self.f = 100_000_000
                self.mode, self.width, self.shift = 'wfm', 180000, 0
            self.center = self.window(self.f)
            for name in ('rate', 'ppm', 'gain', 'direct', 'bias', 'center'):
                self.send(name)

    def set_online(self, online, why=''):
        with self.lock:
            if (online, why) == (self.online, self.why):
                return
            self.online, self.why = online, why
            if not online:
                self.link = None
            self.rev += 1
            self.by = ''
            self.tell()
        log('receiving with %s' % self.tuner if online else 'no reception: %s' % why)

    def samples(self, data):
        """a block of signal from the dongle, to every browser"""
        with self.lock:
            if self.skip:
                self.skip -= len(data)
                if self.skip > 0:
                    return
                self.skip = 0
                return
            head = struct.pack('<dI', self.center, self.rate)
            for c in self.clients:
                c.put(b'IQ', head, data, self.rate)

    # ------------------------------------------------------------ browsers
    def tell(self):
        body = json.dumps(self.state()).encode()
        for c in self.clients:
            c.put(b'ST', body)

    def join(self, client):
        with self.lock:
            if len(self.clients) >= self.max_clients:
                return False
            self.clients.append(client)
            client.put(b'ST', json.dumps(self.state()).encode())
        log('%s listens (%d of %d)' % (client.address, len(self.clients), self.max_clients))
        return True

    def leave(self, client):
        with self.lock:
            if client in self.clients:
                self.clients.remove(client)
        log('%s stopped listening' % client.address)

    def action(self, name):
        """what only a browser can do: it has the signal processing. The one that did something last gets it"""
        with self.lock:
            if not self.clients:
                raise ValueError('scanning happens in the dashboard: open it in a browser first')
            c = max(self.clients, key=lambda c: c.used)
            c.put(b'DO', name.encode())
        return 'sent to the dashboard on ' + c.address


class Client:
    """a browser that listens; frames wait here until the network takes them"""

    def __init__(self, ident, address):
        self.id, self.address, self.used = ident, address, time.monotonic()
        self.q = queue.Queue()
        self.waiting = 0             # seconds of signal in the queue
        self.lost = 0
        self.lock = threading.Lock()

    def put(self, kind, *parts):
        seconds = 0
        if kind == b'IQ':
            head, data, rate = parts
            seconds = len(data) / 2 / rate
            with self.lock:
                if self.waiting + seconds > QUEUE_SECONDS:
                    self.lost += 1
                    return
                self.waiting += seconds
                parts = (head + struct.pack('<I', self.lost), data)
        self.q.put((kind, parts, seconds))

    def get(self, timeout):
        kind, parts, seconds = self.q.get(timeout=timeout)
        with self.lock:
            self.waiting -= seconds
        return struct.pack('<2sHI', kind, 0, sum(map(len, parts))), parts


# ---------------------------------------------------------------- the dongle
class Dongle(threading.Thread):
    """keeps rtl_tcp running, and connects again after an unplugged dongle or a crash"""

    def __init__(self, radio, address, program):
        super().__init__(daemon=True)
        self.radio, self.address, self.program = radio, address, program
        self.proc = None
        self.again = threading.Event()

    @staticmethod
    def usb():
        """-> (is there a dongle, is it a Blog V4)"""
        base, found = '/sys/bus/usb/devices', False
        try:
            devices = os.listdir(base)
        except OSError:
            return True, False       # cannot look: just try
        for d in devices:
            def read(name):
                try:
                    with open(os.path.join(base, d, name)) as f:
                        return f.read().strip()
                except OSError:
                    return ''
            if read('idVendor') == '0bda' and read('idProduct') in ('2832', '2838'):
                found = True
                if read('manufacturer') == 'RTLSDRBlog' and read('product') == 'Blog V4':
                    return True, True
        return found, False

    def restart(self):
        self.again.set()

    def start_program(self):
        host, port = self.address
        self.proc = subprocess.Popen([self.program, '-a', host, '-p', str(port), '-s', str(self.radio.rate)],
                                     stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
        proc, self.said = self.proc, ''

        def follow():
            for line in proc.stdout:
                line = line.strip()
                if re.search(r'usb_claim|busy|error|failed|no supported|not found|permission', line, re.I) and line != self.said:
                    self.said = line
                    log('rtl_tcp: ' + line)
        threading.Thread(target=follow, daemon=True).start()

    def stop_program(self):
        if self.proc:
            self.proc.terminate()
            try:
                self.proc.wait(3)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait()
            self.proc = None

    def connect(self):
        end = time.monotonic() + 10
        while True:
            try:
                return socket.create_connection(self.address, timeout=3)
            except OSError:
                if (self.proc and self.proc.poll() is not None) or time.monotonic() > end:
                    raise ConnectionError(self.said or 'rtl_tcp does not start') from None
                time.sleep(0.2)

    def session(self):
        v4 = False
        if self.program:
            there, v4 = self.usb()
            if not there:
                raise ConnectionError('no RTL-SDR is plugged in')
            self.start_program()
        with self.connect() as link:
            link.settimeout(3)
            head = b''
            while len(head) < 12:
                part = link.recv(12 - len(head))
                if not part:
                    raise ConnectionError('rtl_tcp closed the connection')
                head += part
            magic, tuner, _ = struct.unpack('>4sII', head)
            if magic != b'RTL0':
                raise ConnectionError('this is not rtl_tcp')
            if tuner not in (5, 6):
                raise ConnectionError('this tuner is not supported: ' + TUNERS.get(tuner, str(tuner)))
            link.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
            self.radio.connected(link, tuner, v4)
            buf = bytearray()
            while not self.again.is_set():
                part = link.recv(65536)
                if not part:
                    raise ConnectionError('the dongle stopped')
                buf += part
                size = max(16384, self.radio.rate * 2 * 32 // 1000 // 512 * 512)      # 32 ms, as over USB; even, so I and Q stay in place
                while len(buf) >= size:
                    self.radio.samples(bytes(buf[:size]))
                    del buf[:size]
                self.radio.set_online(True)

    def run(self):
        wait = 1
        while True:
            self.again.clear()
            started = time.monotonic()
            try:
                self.session()
                why = 'restarting'
            except socket.timeout:
                why = 'the dongle gives no signal'
            except OSError as e:
                why = str(e) or type(e).__name__
            except Exception as e:      # whatever happens here, the radio must come back
                why = 'internal error: %r' % e
            self.radio.set_online(False, why)
            self.stop_program()
            wait = 1 if why == 'restarting' or time.monotonic() - started > 30 else min(wait * 2, 10)
            self.again.wait(0.2 if why == 'restarting' else wait)


# ---------------------------------------------------------------- radio commands
HELP = '''tune 100.6 wfm     tune, with or without a mode; "100.6" alone works too
                   up to 3000 is MHz, above that kHz; or write 7135k, 145.5M
mode usb           lsb usb cw cwr am fm wfm
width 2400         filter width in Hz, or: 2.4k
up, down           one step; "up 5" for five steps
squelch 10         0 to 40 dB, or: squelch off
gain 30            0 to 50 dB, or: gain auto
ppm 1              correction of the dongle, -150 to 150
rate 1.024         million samples a second; lower needs less network
bias on            power for an antenna amplifier. Only if yours needs it
direct on          short wave on dongles without upconverter
scan, next, stop   scan the band, in the dashboard that was used last
status             what the radio does now
clients            who is listening
log                the last messages
restart            start the receiver again'''
LOCAL_HELP = '''
password           make a new password for the browser; everyone must log in again
exit               leave; the radio keeps running'''


class Commands:
    def __init__(self, radio, dongle, auth, address):
        self.radio, self.dongle, self.auth, self.address = radio, dongle, auth, address

    def run(self, line, by, local=False):
        words = CONTROL.sub(' ', line).strip().split()
        if not words:
            return ''
        name, args = words[0].lower(), words[1:]
        if re.match(r'[\d.,]', name):
            name, args = 'tune', words
        method = getattr(self, 'do_' + name, None)
        if name == 'password' and not local:
            raise ValueError('only over SSH: server-cli.sh password')
        if not method:
            raise ValueError('unknown command: %s. Type help' % name)
        if name in ('help', 'status', 'up', 'down', 'clients', 'log', 'restart', 'scan', 'next', 'stop', 'password'):
            if args and name not in ('up', 'down', 'log'):
                raise ValueError(name + ' takes nothing after it')
        elif not args:
            raise ValueError('something is missing after "%s". Type help' % name)
        return method(args, by) + (LOCAL_HELP if name == 'help' and local else '')

    def set(self, by, **new):
        self.radio.apply(new, by)
        return self.short()

    def short(self):
        r = self.radio
        text = '%s %s, width %d Hz' % (show_freq(r.f), r.mode.upper(), r.width)
        if not r.online:
            text += '\nno reception: ' + r.why
        elif not r.in_range(r.f):
            text += '\noutside the range of this dongle'
        return text

    def do_help(self, args, by):
        return HELP

    def do_tune(self, args, by):
        mode = args.pop().lower() if len(args) > 1 and args[-1].lower().replace('-', '') in list(WIDTH) + ['nfm'] else None
        f = parse_freq(''.join(args))
        if not self.radio.in_range(f):
            raise ValueError('outside the range: ' + ', '.join('%g to %g MHz' % (a / 1e6, b / 1e6) for a, b in self.radio.ranges())
                             + ('' if self.radio.v4 or self.radio.direct or f > 28_800_000 else '. For short wave: direct on'))
        new = {'f': f}
        if mode:
            new['mode'] = mode.replace('-', '').replace('nfm', 'fm')
        return self.set(by, **new)

    def do_mode(self, args, by):
        return self.set(by, mode=args[0].lower().replace('-', '').replace('nfm', 'fm'))

    def do_width(self, args, by):
        m = re.fullmatch(r'(\d*[.,]?\d+)(k?)(?:hz)?', ''.join(args).lower())
        if not m:
            raise ValueError('a width in Hz, such as 2400 or 2.4k')
        return self.set(by, width=number(m[1]) * (1000 if m[2] else 1))

    def step(self, args, by, sign):
        n = int(args[0]) if args and args[0].isdigit() else 1 if not args else None
        if not n or n > 1000:
            raise ValueError('a number of steps from 1 to 1000')
        with self.radio.lock:
            step = STEP[self.radio.mode]
            f = self.radio.f + sign * n * step
            f = round(f / step) * step if step >= 1000 else f
            if not self.radio.in_range(f):
                raise ValueError('outside the range of this dongle')
            return self.set(by, f=f)

    def do_up(self, args, by):
        return self.step(args, by, 1)

    def do_down(self, args, by):
        return self.step(args, by, -1)

    @staticmethod
    def switch(args):
        if args[0].lower() not in ('on', 'off'):
            raise ValueError('on or off')
        return args[0].lower() == 'on'

    def do_squelch(self, args, by):
        if args[0].lower() == 'off':
            self.radio.apply({'sql': False}, by)
            return 'squelch off'
        self.radio.apply({'sql': True, 'sqlDb': number(args[0])}, by)
        return 'squelch %d dB' % self.radio.sqlDb

    def do_gain(self, args, by):
        self.radio.apply({'gain': None if args[0].lower() == 'auto' else number(args[0])}, by)
        return 'gain ' + ('auto' if self.radio.gain is None else '%g dB' % self.radio.gain)

    def do_ppm(self, args, by):
        self.radio.apply({'ppm': number(args[0])}, by)
        return 'ppm %d' % self.radio.ppm

    def do_rate(self, args, by):
        v = number(args[0])
        self.radio.apply({'rate': round(v * 1e6 if v < 10 else v)}, by)
        return 'rate %g million samples a second' % (self.radio.rate / 1e6)

    def do_bias(self, args, by):
        self.radio.apply({'bias': self.switch(args)}, by)
        return 'bias tee ' + ('on: there is voltage on the antenna socket' if self.radio.bias else 'off')

    def do_direct(self, args, by):
        self.radio.apply({'direct': self.switch(args)}, by)
        return 'direct sampling ' + ('on' if self.radio.direct else 'off')

    def do_scan(self, args, by):
        return self.radio.action('scan')

    def do_next(self, args, by):
        return self.radio.action('next')

    def do_stop(self, args, by):
        return self.radio.action('stop')

    def do_status(self, args, by):
        r = self.radio
        lines = [self.short(), 'tuner %s, %g million samples a second, gain %s, ppm %d' % (r.tuner or 'none', r.rate / 1e6, 'auto' if r.gain is None else '%g dB' % r.gain, r.ppm),
                 'squelch %s, bias tee %s, direct sampling %s' % ('%d dB' % r.sqlDb if r.sql else 'off', 'on' if r.bias else 'off', 'on' if r.direct else 'off'),
                 'listening: %d of at most %d' % (len(r.clients), r.max_clients), 'dashboard: ' + self.address()]
        return '\n'.join(lines)

    def do_clients(self, args, by):
        with self.radio.lock:
            return '\n'.join('%s, %d blocks missed' % (c.address, c.lost) for c in self.radio.clients) or 'nobody is listening'

    def do_log(self, args, by):
        n = int(args[0]) if args and args[0].isdigit() else 20
        return '\n'.join(list(LOG)[-max(1, min(n, 200)):])

    def do_restart(self, args, by):
        self.dongle.restart()
        return 'the receiver starts again'

    def do_password(self, args, by):
        return 'New password: %s\nEveryone must log in again. It is not shown a second time.' % self.auth.new_password()


# ---------------------------------------------------------------- login
class Auth:
    """one password; the disk holds only hashes of it and of the sessions"""

    def __init__(self, data):
        self.file = os.path.join(data, 'login.json')
        self.lock = threading.Lock()
        self.wrong = {}              # address: [number, free again at]
        self.salt = self.hash = ''
        self.sessions = {}           # hash of the token: valid until
        try:
            with open(self.file) as f:
                o = json.load(f)
            self.salt, self.hash, self.sessions = o['salt'], o['hash'], dict(o['sessions'])
        except FileNotFoundError:
            pass
        except (OSError, ValueError, KeyError, TypeError) as e:
            log('login file not read, make a new password: %s' % e)

    def save(self):
        fd = os.open(self.file + '.tmp', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, 'w') as f:
            json.dump({'salt': self.salt, 'hash': self.hash, 'sessions': self.sessions}, f)
        os.replace(self.file + '.tmp', self.file)

    @staticmethod
    def digest(password, salt):
        return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2 ** 14, r=8, p=1).hex()

    def new_password(self):
        letters = 'abcdefghjkmnpqrstuvwxyz23456789'      # nothing that looks like something else
        password = '-'.join(''.join(secrets.choice(letters) for _ in range(5)) for _ in range(3))
        with self.lock:
            self.salt = secrets.token_hex(16)
            self.hash, self.sessions = self.digest(password, self.salt), {}
            self.save()
        log('new password made')
        return password

    def login(self, password, address):
        """-> token, or None for a wrong password, or the seconds to wait"""
        with self.lock:              # one at a time: guessing in parallel does not help
            now = time.monotonic()
            n, until = self.wrong.get(address, (0, 0))
            if until > now:
                return int(until - now) + 1
            if self.hash and hmac.compare_digest(self.digest(password[:200], self.salt), self.hash):
                self.wrong.pop(address, None)
                token = secrets.token_urlsafe(32)
                t = time.time()
                self.sessions = {k: v for k, v in self.sessions.items() if v > t}
                self.sessions[self.key(token)] = t + SESSION_DAYS * 86400
                self.save()
                log('%s logged in' % address)
                return token
            if len(self.wrong) > 1000:
                self.wrong.clear()
            self.wrong[address] = (n + 1, now + (0 if n < 4 else min(600, 15 * 2 ** (n - 4))))
            log('%s gave a wrong password' % address)
            time.sleep(0.5)
            return None

    @staticmethod
    def key(token):
        return hashlib.sha256(token.encode()).hexdigest()

    def valid(self, token):
        return bool(token) and self.sessions.get(self.key(token), 0) > time.time()

    def logout(self, token):
        with self.lock:
            if self.sessions.pop(self.key(token), None):
                self.save()


# ---------------------------------------------------------------- https
class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version, sys_version = 'SDR-Advanced', ''
    timeout = 30

    def log_message(self, fmt, *args):
        pass

    def token(self):
        try:
            c = http.cookies.SimpleCookie(self.headers.get('Cookie', '')).get('sdr')
            return c.value if c else ''
        except http.cookies.CookieError:
            return ''

    def answer(self, code, body=b'', kind='text/plain; charset=utf-8', extra=()):
        if isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.common()
        for k, v in extra:
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def common(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'same-origin')      # with no-referrer a browser sends 'Origin: null' for the login

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        url = urlsplit(self.path)
        if not self.server.auth.valid(self.token()):
            if url.path in ('/', '/index.html', '/login'):
                self.login_page()
            else:
                self.answer(401, 'log in first')
        elif url.path == '/api/stream' and self.command == 'GET':
            self.stream(parse_qs(url.query).get('id', [''])[0][:40])
        elif url.path == '/api/state':
            self.answer(200, json.dumps(self.server.radio.state()), TYPES['.json'])
        elif url.path == '/login':
            self.answer(303, extra=[('Location', '/')])
        else:
            self.file(url.path)

    def login_page(self, message='', code=200):
        with open(os.path.join(HERE, 'login.html'), encoding='utf-8') as f:
            page = f.read().replace('<!--message-->', message)
        self.answer(code, page, TYPES['.html'], [('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'")])

    def file(self, path):
        path = posixpath.normpath(unquote(path)).lstrip('/') or 'index.html'
        parts, kind = path.split('/'), TYPES.get(os.path.splitext(path)[1].lower())
        full = os.path.realpath(os.path.join(self.server.app, *parts))
        if not kind or any(p.startswith('.') for p in parts) or parts[0] in ('tools', 'test') or not full.startswith(self.server.app + os.sep):
            self.answer(404, 'not found')
            return
        try:
            with open(full, 'rb') as f:
                data = f.read()
        except OSError:
            self.answer(404, 'not found')
            return
        if path == 'index.html':      # tells the dashboard that the dongle is here
            data = data.replace(b'<html lang="nl">', b'<html lang="nl" data-server="pi">', 1)
        tag = '"%s"' % hashlib.sha256(data).hexdigest()[:20]
        if self.headers.get('If-None-Match') == tag:
            self.send_response(304)
            self.send_header('ETag', tag)
            self.common()
            self.end_headers()
            return
        self.answer(200, data, kind, [('ETag', tag)])

    def stream(self, ident):
        """one answer that never ends: frames of 2 letters, 2 zero bytes, the length and the content"""
        radio, client = self.server.radio, Client(ident, self.client_address[0])
        if not radio.join(client):
            self.answer(503, 'too many listeners')
            return
        self.close_connection = True
        token = self.token()
        try:
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Connection', 'close')
            self.common()
            self.end_headers()
            while self.server.auth.valid(token):
                try:
                    head, parts = client.get(2)
                except queue.Empty:
                    head, parts = struct.pack('<2sHI', b'HI', 0, 0), ()      # still here; also finds a browser that left
                for p in (head,) + tuple(parts):
                    self.wfile.write(p)
        except (OSError, ssl.SSLError):
            pass
        finally:
            radio.leave(client)

    def body(self):
        n = self.headers.get('Content-Length', '')
        if not (n.isascii() and n.isdigit()) or int(n) > MAX_BODY:
            self.close_connection = True
            return None
        return self.rfile.read(int(n))

    def same_site(self):
        origin = self.headers.get('Origin')
        return not origin or urlsplit(origin).netloc == self.headers.get('Host')

    def do_POST(self):
        path, body = self.path.split('?')[0], self.body()
        if body is None:
            self.answer(413, 'too large')
        elif not self.same_site():
            self.answer(403, 'another web site')
        elif path == '/login':
            password = parse_qs(body.decode('utf-8', 'replace')).get('password', [''])[0]
            r = self.server.auth.login(password.strip(), self.client_address[0])
            if isinstance(r, str):
                self.answer(303, extra=[('Location', '/'), ('Set-Cookie', 'sdr=%s; Path=/; Max-Age=%d; HttpOnly; Secure; SameSite=Strict' % (r, SESSION_DAYS * 86400))])
            else:
                self.login_page('Te vaak fout. Wacht %d seconden.' % r if r else 'Dit wachtwoord klopt niet.', 429 if r else 401)
        elif not self.server.auth.valid(self.token()):
            self.answer(401, 'log in first')
        elif not self.headers.get('X-SDR'):      # another web site cannot send this
            self.answer(403, 'header missing')
        elif path == '/api/logout':
            self.server.auth.logout(self.token())
            self.answer(200, 'ok')
        elif path in ('/api/set', '/api/command'):
            self.order(path, body)
        else:
            self.answer(404, 'not found')

    def order(self, path, body):
        try:
            o = json.loads(body)
            if not isinstance(o, dict):
                raise ValueError('an object is expected')
            ident = str(o.get('id', ''))[:40]
            for c in list(self.server.radio.clients):
                if ident and c.id == ident:
                    c.used = time.monotonic()
            if path == '/api/set':
                self.answer(200, json.dumps(self.server.radio.apply(o.get('set'), ident)), TYPES['.json'])
            else:
                self.answer(200, json.dumps({'text': self.server.commands.run(str(o.get('line', ''))[:200], 'cli')}), TYPES['.json'])
        except (ValueError, OverflowError) as e:
            self.answer(400, json.dumps({'error': str(e)}), TYPES['.json'])


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 32

    def __init__(self, address, context, **parts):
        self.address_family = socket.AF_INET6 if ':' in address[0] else socket.AF_INET
        super().__init__(address, Handler)
        self.context = context
        self.room = threading.BoundedSemaphore(64)
        self.__dict__.update(parts)

    def server_bind(self):
        if self.address_family == socket.AF_INET6:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def process_request(self, request, client_address):
        if not self.room.acquire(blocking=False):
            self.shutdown_request(request)
            return
        super().process_request(request, client_address)

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.room.release()

    def finish_request(self, request, client_address):      # in the thread of this browser
        address = client_address[0][7:] if client_address[0].startswith('::ffff:') else client_address[0]
        request.settimeout(10)
        request.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        request.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, 262144)      # not seconds of old signal in the network buffer
        first = request.recv(1, socket.MSG_PEEK)
        if first and first != b'\x16':      # http instead of https
            self.redirect(request)
            return
        if not first:
            return
        tls = self.context.wrap_socket(request, server_side=True, do_handshake_on_connect=False)
        try:
            tls.do_handshake()
            Handler(tls, (address,) + tuple(client_address[1:]), self)
        finally:
            try:
                tls.close()
            except OSError:
                pass

    @staticmethod
    def redirect(request):
        text = b''
        while b'\r\n\r\n' not in text and len(text) < 8192:
            part = request.recv(4096)
            if not part:
                return
            text += part
        host = re.search(rb'\r\nhost: *([A-Za-z0-9.:\[\]_-]+)', text, re.I)
        if host:
            request.sendall(b'HTTP/1.1 301 Moved\r\nLocation: https://' + host[1] + b'/\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], OSError):      # a browser that left, or refused the certificate
            log('internal error: %r' % sys.exc_info()[1])


def own_address():
    """the address of this computer in the network; nothing is sent"""
    for family, target in ((socket.AF_INET, '192.0.2.1'), (socket.AF_INET6, '2001:db8::1')):
        with socket.socket(family, socket.SOCK_DGRAM) as s:
            try:
                s.connect((target, 9))
                a = s.getsockname()[0]
                return '[%s]' % a if ':' in a else a
            except OSError:
                continue
    return 'localhost'


def certificate(data):
    """a certificate that this computer makes for itself, again a month before it ends"""
    cert, key = os.path.join(data, 'cert.pem'), os.path.join(data, 'key.pem')
    if os.path.exists(cert) and os.path.exists(key) and \
            subprocess.run(['openssl', 'x509', '-checkend', str(30 * 86400), '-noout', '-in', cert], stdout=subprocess.DEVNULL).returncode == 0:
        return cert, key
    host = re.sub(r'[^A-Za-z0-9-]', '', socket.gethostname().split('.')[0])[:60] or 'sdr'
    names = ['DNS:' + host, 'DNS:' + host + '.local', 'DNS:localhost', 'IP:127.0.0.1']
    ip = own_address()
    if ip != 'localhost':
        names.append('IP:' + ip.strip('[]'))
    old = os.umask(0o077)
    try:
        # 820 days: Apple devices refuse certificates that are valid for more than 825
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '820', '-subj', '/CN=' + host,
                        '-addext', 'subjectAltName=' + ','.join(names), '-addext', 'extendedKeyUsage=serverAuth',
                        '-keyout', key + '.new', '-out', cert + '.new'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    except subprocess.CalledProcessError as e:
        sys.exit('openssl could not make a certificate: ' + e.stderr.decode(errors='replace'))
    finally:
        os.umask(old)
    os.replace(key + '.new', key)
    os.replace(cert + '.new', cert)
    log('new certificate made')
    return cert, key


# ---------------------------------------------------------------- the local command line
class Control(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    """one line of JSON in, one out. Who may open the file may control the radio and set the password"""
    daemon_threads = True

    class RequestHandlerClass(socketserver.StreamRequestHandler):
        def handle(self):
            try:
                for raw in self.rfile:
                    try:
                        out = {'text': self.server.commands.run(str(json.loads(raw)['line'])[:200], 'cli', local=True)}
                    except (ValueError, KeyError, TypeError, OverflowError) as e:
                        out = {'error': str(e)}
                    self.wfile.write(json.dumps(out).encode() + b'\n')
            except OSError:
                pass

    def __init__(self, path, commands):
        self.commands = commands
        try:
            os.unlink(path)
        except FileNotFoundError:
            pass
        old = os.umask(0o117)      # the owner and the group
        try:
            super().__init__(path, self.RequestHandlerClass)
        finally:
            os.umask(old)


def ask(path, line):
    with socket.socket(socket.AF_UNIX) as s:
        s.settimeout(20)
        s.connect(path)
        s.sendall(json.dumps({'line': line}).encode() + b'\n')
        with s.makefile('rb') as f:
            raw = f.readline()
    if not raw:
        raise ConnectionError('no answer')
    return json.loads(raw)


def cli(path, words):
    def failed(e):
        if isinstance(e, PermissionError):
            return 'you may not control the radio as this user. Use the user that installed it'
        return 'the radio service does not run. Start it with: sudo systemctl start sdr-advanced'
    if words:
        try:
            out = ask(path, ' '.join(words))
        except OSError as e:
            print(failed(e), file=sys.stderr)
            return 3
        print(out.get('text', out.get('error')), file=sys.stderr if 'error' in out else sys.stdout)
        return 1 if 'error' in out else 0
    try:
        import readline      # noqa: F401  arrow keys and history
    except ImportError:
        pass
    print('SDR Advanced. Type help for the commands, exit to leave. The radio keeps running.')
    first = 'status'
    while True:
        try:
            line = first or input('sdr> ')
        except EOFError:
            print()
            return 0
        except KeyboardInterrupt:      # Ctrl+C clears the line, it never ends the command line
            print()
            continue
        first = ''
        if line.strip().lower() in ('exit', 'quit'):
            return 0
        if not line.strip():
            continue
        try:
            out = ask(path, line)
            print(out.get('text', 'Error: %s' % out.get('error')))
        except KeyboardInterrupt:
            print()
        except (OSError, ValueError) as e:
            print(failed(e))


def main():
    ap = argparse.ArgumentParser(description='Radio service for a computer without a screen')
    ap.add_argument('--app', default=os.path.join(HERE, '..', 'app'), help='folder of the dashboard')
    ap.add_argument('--data', default='/var/lib/sdr-advanced', help='folder for the settings, login and certificate')
    ap.add_argument('--socket', default=SOCKET, help='file for the local command line')
    ap.add_argument('--port', type=int, default=8443)
    ap.add_argument('--listen', default='', help='address to listen on; empty: every network')
    ap.add_argument('--max-clients', type=int, help='browsers at the same time')
    ap.add_argument('--rtl-tcp', metavar='HOST:PORT', help='use an rtl_tcp that runs already')
    ap.add_argument('--cli', nargs=argparse.REMAINDER, metavar='COMMAND', help='command line; everything after it is a command')
    a = ap.parse_args()
    if a.cli is not None:
        sys.exit(cli(a.socket, a.cli))

    app = os.path.realpath(a.app)
    if not os.path.isfile(os.path.join(app, 'index.html')):
        sys.exit('index.html not found in ' + app)
    os.makedirs(a.data, mode=0o700, exist_ok=True)
    if a.rtl_tcp:
        host, _, port = a.rtl_tcp.rpartition(':')
        address, program = (host, int(port)), None
    else:
        address, program = ('127.0.0.1', 18865), shutil.which('rtl_tcp')
        if not program:
            sys.exit('rtl_tcp not found. Install it with: sudo apt install rtl-sdr')
    clients = a.max_clients
    if not clients:
        try:
            with open('/proc/device-tree/model') as f:
                model = f.read()
        except OSError:
            model = ''
        clients = 2 if re.search(r'Raspberry Pi (3|2|Zero)', model) else 4

    radio, auth = Radio(a.data, clients), Auth(a.data)
    dongle = Dongle(radio, address, program)
    commands = Commands(radio, dongle, auth, lambda: 'https://%s:%d/' % (own_address(), a.port))
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(*certificate(a.data))
    try:
        server = Server((a.listen or '::', a.port), context, radio=radio, auth=auth, commands=commands, app=app)
    except OSError as e:
        if a.listen:
            sys.exit('port %d: %s' % (a.port, e.strerror))
        try:
            server = Server(('0.0.0.0', a.port), context, radio=radio, auth=auth, commands=commands, app=app)      # a computer without IPv6
        except OSError as e:
            sys.exit('port %d: %s' % (a.port, e.strerror))
    control = Control(a.socket, commands)
    threading.Thread(target=control.serve_forever, daemon=True).start()
    dongle.start()
    log('dashboard: ' + commands.address())
    if not auth.hash:
        log('no password yet, nobody can log in. Make one with: server-cli.sh password')

    import signal

    def end(*_):
        raise SystemExit(0)
    signal.signal(signal.SIGTERM, end)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if radio.save_timer:
            radio.save()
        dongle.stop_program()


if __name__ == '__main__':
    main()
