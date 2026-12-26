"""Exercise original URLs on a private HTTPS listener with no Worker or network fallback.

Only the reduced Pages folder and a separate checkout of the stored documents are
served. The complete build is a read-only reference for the client. This rehearsal
does not check the configuration of any external host.
"""
import asyncio
from hashlib import sha256
import http.client
import json
from pathlib import Path
import ssl
import subprocess
import sys
import tempfile
from urllib.parse import quote

from aiohttp import web
from store import CHUNK, PREFIX, TYPES, checked_core, inventory, require, store_files

HOST = '127.0.0.1'


def check_responses(port, cert, full, core, selected, reference, watch, missing):
    conn = http.client.HTTPSConnection(HOST, port, timeout=30,
                                       context=ssl.create_default_context(cafile=cert))

    def request(method, name, status, limit, query='', **headers):
        url = PREFIX + quote(name, safe='/') + query
        conn.request(method, url, headers={'Accept-Encoding': 'identity', **headers})
        response = conn.getresponse()
        require(response.status == status, f'{url} returned {response.status}, expected {status}')
        data = response.read(limit + 1)
        require(len(data) <= limit, 'Excess data at ' + url)
        return response.headers, data

    try:
        request('GET', missing, 404, 0)
        request('GET', 'missing-rehearsal-link.pdf', 404, 0)
        encoded = multipart = 0
        probes = {}
        for name, (n, digest) in selected.items():
            ext = Path(name).suffix
            headers, data = request('GET', name, 200, n)
            require(len(data) == n and sha256(data).hexdigest() == digest, 'Wrong bytes ' + name)
            require(headers.get_content_type() == TYPES[ext], 'Wrong type ' + name)
            require(headers['X-Test-Source'] == ('pages' if name in core else 'standby'), name)
            require(headers['Cache-Control'] == 'no-cache', 'Unexpected cache policy ' + name)
            probes.setdefault(ext, name)
            if quote(name, safe='/') != name:
                encoded += 1
                probes.setdefault('encoded', name)
            if n > CHUNK:
                multipart += 1
                probes[name] = name
        require(encoded and multipart, 'Missing coverage of encoded or multipart paths')
        for name in set(probes.values()):
            n, _ = selected[name]
            query = '?download=1&lesson=Spring%201'
            head, _ = request('HEAD', name, 200, 0, query)
            require(head['ETag'] and int(head['Content-Length']) == n, 'Bad HEAD ' + name)
            request('GET', name, 304, 0, query, **{'If-None-Match': head['ETag']})
            start = CHUNK - 16 if n > CHUNK else 0
            end = min(n - 1, start + 31)
            headers, data = request('GET', name, 206, end-start+1, query,
                                    Range=f'bytes={start}-{end}')
            require(headers['Content-Range'] == f'bytes {start}-{end}/{n}', 'Bad range ' + name)
            with (reference/name).open('rb') as stream:
                stream.seek(start)
                require(data == stream.read(end-start+1), 'Bad range contents ' + name)
        for path in watch:
            name, sep, query = path.partition('?')
            key = name + 'index.html' if not name or name.endswith('/') else name
            n, digest = full[key]
            headers, data = request('GET', name, 200, n, sep + query)
            require(headers['X-Test-Source'] == 'pages' and len(data) == n and
                    sha256(data).hexdigest() == digest, 'Classroom mismatch ' + path)
        print('LOOPBACK HTTPS PASS', len(selected), 'downloads,', encoded, 'encoded,',
              multipart, 'multipart,', len(set(probes.values())), 'range/ETag probes,',
              len(watch), 'classroom URLs, two expected 404s. Live routing untested.')
    finally:
        conn.close()


async def rehearse(reference, pages, store):
    selected = store_files(store)
    full = inventory(reference)
    core = inventory(pages)
    watch = json.loads(Path(__file__).with_name('watch.json').read_text())
    watch += ['subject.html?subject=science', 'kits/class_tools/My_tools.html', 'resources.json']
    require(len(set(watch)) == 27, 'Incomplete classroom checks')
    expected = checked_core(full, selected, [])
    require(core == expected, 'Unexpected reduced publication')
    # Withhold a known single-part file for the first request only. Never remove it.
    missing = min(selected.keys() - core.keys())
    withheld = {missing}

    async def serve(req):
        name = req.path[len(PREFIX):]
        if not name or name.endswith('/'):
            name += 'index.html'
        if name in withheld:
            withheld.remove(name)
            return web.Response(status=404)
        if name in core:
            root, source = pages, 'pages'
        elif name in selected:
            root, source = store/'downloads', 'standby'
        else:
            return web.Response(status=404)
        headers = {'Cache-Control': 'no-cache', 'X-Test-Source': source}
        if name in selected:
            headers['Content-Type'] = TYPES[Path(name).suffix]
        return web.FileResponse(root/name, headers=headers)

    with tempfile.TemporaryDirectory() as tmp:
        key, cert = Path(tmp)/'key.pem', Path(tmp)/'cert.pem'
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
                        '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:' + HOST,
                        '-keyout', key, '-out', cert], check=True, capture_output=True)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(cert, key)
        app = web.Application()
        app.router.add_get(PREFIX + '{name:.*}', serve)
        runner = web.AppRunner(app, access_log=None)
        await runner.setup()
        try:
            await web.TCPSite(runner, HOST, 0, ssl_context=context).start()
            await asyncio.to_thread(check_responses, runner.addresses[0][1], cert,
                                    full, core, selected, reference, watch, missing)
            require(not withheld, 'Missing-file control was skipped')
        finally:
            await runner.cleanup()


if __name__ == '__main__':
    asyncio.run(rehearse(*map(Path, sys.argv[1:])))
