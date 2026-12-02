from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
import os
ROOT = Path(__file__).resolve().parent
if __name__ == '__main__':
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    for port in range(8000, 8011):
        try:
            server = ThreadingHTTPServer(('127.0.0.1', port), handler)
            break
        except OSError:
            continue
    else:
        raise SystemExit('Ports 8000-8010 are unavailable.')
    url = f'http://127.0.0.1:{port}/index.html'
    print(f'Office3D: {url}\nPress Ctrl+C to stop.', flush=True)
    if not os.environ.get('OFFICE_NO_BROWSER'):
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
