"""Small standard-library CDP client for native input and viewport checks.

The connection is only to the dedicated local Chrome process started by the test.
No installed browser profile or external service is accessed.
"""
import base64
import hashlib
import json
import os
from pathlib import Path
import socket
import struct
import subprocess
import time
import urllib.parse
import urllib.request


class Browser:
    def __init__(self, executable, profile):
        self.profile = Path(profile)
        self.profile.mkdir(parents=True, exist_ok=True)
        port_file = self.profile / 'DevToolsActivePort'
        port_file.unlink(missing_ok=True)
        self.log = (self.profile.parent / 'interactive.stderr.log').open('wb')
        self.process = subprocess.Popen([
            executable, '--headless=new', '--disable-gpu', '--no-first-run',
            '--no-default-browser-check', '--disable-background-networking', '--disable-extensions',
            '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
            f'--user-data-dir={self.profile}', 'about:blank'
        ], stdout=subprocess.DEVNULL, stderr=self.log,
            creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        self.sock = None
        self.sequence = 0
        self.errors = []
        try:
            deadline = time.monotonic() + 15
            while not port_file.exists():
                if self.process.poll() is not None or time.monotonic() > deadline:
                    raise RuntimeError('Chrome did not start its local test endpoint')
                time.sleep(.1)
            port = int(port_file.read_text().splitlines()[0])
            with urllib.request.urlopen(f'http://127.0.0.1:{port}/json/list', timeout=5) as response:
                targets = json.load(response)
            target = next(t for t in targets if t['type'] == 'page')
            url = urllib.parse.urlsplit(target['webSocketDebuggerUrl'])
            self.sock = socket.create_connection((url.hostname, url.port), timeout=15)
            key = base64.b64encode(os.urandom(16)).decode()
            request = (f'GET {url.path} HTTP/1.1\r\nHost: {url.netloc}\r\nUpgrade: websocket\r\n'
                       f'Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n')
            self.sock.sendall(request.encode())
            header = b''
            while not header.endswith(b'\r\n\r\n'):
                header += self.sock.recv(1)
            expected = base64.b64encode(hashlib.sha1((key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest())
            if header.split(b'\r\n',1)[0].split(b' ')[1] != b'101' or expected not in header:
                raise RuntimeError('Local DevTools WebSocket handshake failed')
            self.call('Page.enable')
            self.call('Runtime.enable')
        except Exception:
            self.close()
            raise

    def _read(self, count):
        result = b''
        while len(result) < count:
            part = self.sock.recv(count-len(result))
            if not part:
                raise RuntimeError('Local browser connection closed')
            result += part
        return result

    def _send(self, payload, opcode=1):
        mask = os.urandom(4)
        size = len(payload)
        header = bytes([0x80|opcode, 0x80|(size if size<126 else 126 if size<65536 else 127)])
        if size >= 126:
            header += struct.pack('!H' if size<65536 else '!Q', size)
        self.sock.sendall(header+mask+bytes(b^mask[i%4] for i,b in enumerate(payload)))

    def _message(self):
        payload = b''
        while True:
            first, second = self._read(2)
            length = second & 127
            if length == 126:
                length = struct.unpack('!H', self._read(2))[0]
            elif length == 127:
                length = struct.unpack('!Q', self._read(8))[0]
            mask = self._read(4) if second & 128 else None
            chunk = self._read(length)
            if mask:
                chunk = bytes(b^mask[i%4] for i,b in enumerate(chunk))
            opcode = first & 15
            if opcode == 8:
                raise RuntimeError('Browser closed the test connection')
            if opcode == 9:
                self._send(chunk, 10)
                continue
            if opcode in (0,1):
                payload += chunk
                if first & 128:
                    return json.loads(payload)

    def call(self, method, params=None):
        self.sequence += 1
        sequence = self.sequence
        self._send(json.dumps({'id':sequence,'method':method,'params':params or {}}).encode())
        while True:
            message = self._message()
            if message.get('method') == 'Runtime.exceptionThrown':
                self.errors.append(message['params']['exceptionDetails'])
            if message.get('id') == sequence:
                if 'error' in message:
                    raise RuntimeError(message['error'])
                return message.get('result', {})

    def evaluate(self, expression):
        result = self.call('Runtime.evaluate', {'expression':expression,'returnByValue':True,'awaitPromise':True})
        if 'exceptionDetails' in result:
            raise RuntimeError(result['exceptionDetails'])
        return result['result'].get('value')

    def open(self, url):
        self.call('Page.navigate', {'url':url})
        deadline = time.monotonic()+10
        while not self.evaluate('document.readyState === "complete" && !!document.querySelector(".matrix-inputs input")'):
            if time.monotonic()>deadline:
                raise RuntimeError('Application did not finish loading')
            time.sleep(.1)

    def viewport(self, width, height, mobile=False):
        self.call('Emulation.setDeviceMetricsOverride', {'width':width,'height':height,'deviceScaleFactor':1,'mobile':mobile})
        time.sleep(.15)

    def screenshot(self, path):
        result = self.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':False})
        Path(path).write_bytes(base64.b64decode(result['data']))

    def close(self):
        if self.sock:
            self.sock.close()
        if self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=5)
        self.log.close()
