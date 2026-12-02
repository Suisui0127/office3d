from pathlib import Path
from hashlib import sha256
import json, urllib.request, struct, concurrent.futures
ROOT=Path(__file__).resolve().parent
ASSETS=ROOT/'assets'; ASSETS.mkdir(exist_ok=True)
manifest=json.loads((ROOT/'asset_manifest.json').read_text(encoding='utf-8'))
def valid(data, checksum=None):
    valid_header = (len(data) > 20 and data[:4] == b'glTF'
                    and struct.unpack_from('<I', data, 4)[0] == 2
                    and struct.unpack_from('<I', data, 8)[0] == len(data))
    return valid_header and (checksum is None or sha256(data).hexdigest() == checksum)
def download(m):
    dest=ASSETS/m['file']
    checksum=m.get('sha256')
    try:
        if dest.exists() and valid(dest.read_bytes(), checksum): return (m['file'],True,'cached')
        req=urllib.request.Request(m['url'],headers={'User-Agent':'Office3D-ModelDownloader/2.0'})
        with urllib.request.urlopen(req,timeout=60) as r: data=r.read()
        if not valid(data, checksum): raise ValueError('Invalid GLB or checksum mismatch')
        tmp=dest.with_suffix('.tmp');tmp.write_bytes(data);tmp.replace(dest)
        return (m['file'],True,'downloaded')
    except Exception as e: return (m['file'],False,str(e))
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results=list(pool.map(download,manifest.values()))
    for name,ok,msg in results: print(('OK' if ok else 'FAIL'),name,msg)
    print(sum(ok for _,ok,_ in results),'/',len(results),'models ready')
