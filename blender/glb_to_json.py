"""Turn room GLBs into glTF JSON (geometry inlined) + separate JPEG textures, since the artifact host can't serve .glb.
Usage: python3 glb_to_json.py <dir with room.glb files>   (writes room.scene.json and room-N.jpg next to them, removes the .glb)"""
import sys, json, struct, base64, os, re
D = sys.argv[1]
for f in sorted(os.listdir(D)):
    if not f.endswith('.glb'):
        continue
    r = f[:-4]
    b = open(os.path.join(D, f), 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    g = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack('<I', b[off:off + 4])[0]
    BIN = b[off + 8:off + 8 + bl]
    img_views = {im['bufferView'] for im in g.get('images', [])}
    newbin, remap = bytearray(), {}
    for i, v in enumerate(g['bufferViews']):
        if i in img_views:
            continue
        while len(newbin) % 4:
            newbin.append(0)
        s = v.get('byteOffset', 0)
        remap[i] = len(newbin)
        newbin += BIN[s:s + v['byteLength']]
    for i, im in enumerate(g.get('images', [])):
        v = g['bufferViews'][im['bufferView']]
        s = v.get('byteOffset', 0)
        name = f'{r}-{i}.jpg'
        open(os.path.join(D, name), 'wb').write(BIN[s:s + v['byteLength']])
        del im['bufferView']
        im.pop('mimeType', None)
        im['uri'] = name
    keep = [i for i in range(len(g['bufferViews'])) if i not in img_views]
    idx = {o: n for n, o in enumerate(keep)}
    g['bufferViews'] = [{**g['bufferViews'][o], 'byteOffset': remap[o]} for o in keep]
    for a in g['accessors']:
        if 'bufferView' in a:
            a['bufferView'] = idx[a['bufferView']]
    for n in g['nodes']:  # Blender adds .001 when several rooms share one file
        n['name'] = re.sub(r'\.\d{3}$', '', n.get('name', ''))
    g['buffers'] = [{'byteLength': len(newbin), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(newbin)).decode()}]
    json.dump(g, open(os.path.join(D, r + '.scene.json'), 'w'), separators=(',', ':'))
    os.remove(os.path.join(D, f))
    print(r, 'ok')
