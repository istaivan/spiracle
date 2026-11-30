#!/usr/bin/env python3
"""linecount.py — standing line-count block for ROADMAP.md + live/linecount.js."""
import os, re, sys, argparse

for _s in ('stdout', 'stderr'):
    _st = getattr(sys, _s, None)
    try:
        if _st is not None and hasattr(_st, 'reconfigure'):
            _st.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

PATH_OVERRIDES = {}
EXCLUDE_DIRS = {
    'vendor', '_playbooks', 'node_modules', '__pycache__', '.git',
    'Intermediate', 'Saved', 'Binaries', 'DerivedDataCache', '.vs',
    'assets', 'target', 'polyitch', 'polyasset', 'ImportStaging', 'pkg-rust', 'pkg-zig', 'pkg-go',
    'pkg-as', 'pkg-cpp', 'pkg-clang', 'pkg-python', 'pkg-csharp',
    'pkg-d', 'pkg-grain', 'pkg-odin', 'pkg-wat',
    'Claude Fork Versions', 'Rosebud versions', 'music',
}
GENERATED = {'live/ExodusCatalog.js', 'live/linecount.js'}
SYNCED_COPIES = {'ue5/Source/Spiracle/Private/spiracle_kernel.c'}

LANGS = [
    ('JavaScript', ('.js', '.mjs'), 'the shipping client, the swarm, the catalog glue, the twins'),
    ('C99', ('.c',), 'the dual-path kernel: chitin, spawn, mix, the belt-law millioxygen tick, 72 theatres'),
    ('C++', ('.cpp', '.h'), 'the UE5 runtime module, raid subsystem, swarm SoA'),
    ('C#', ('.cs',), 'UnrealBuildTool rules'),
    ('Rust', ('.rs',), 'the chitin ledger, harvest total, gland multiplier (wasm)'),
    ('Zig', ('.zig',), 'swarm LOD and spatial cell (wasm)'),
    ('D', ('.d',), 'CONPLAN legality for all 64 layout archetypes, CTFE table (wasm)'),
    ('Grain', ('.gr',), 'incineration stricture and cordon cost, per belt and theme (wasm)'),
    ('Odin', ('.odin',), 'the cadastre and THE BELT LAW: 8 belts x 9 theatres of oxygen (wasm)'),
    ('WAT', ('.wat',), 'THE MIX and session egg slot, hand-written'),
    ('Go', ('.go',), 'the entomology namer hash and pick (TinyGo wasm)'),
    ('AssemblyScript', ('.ts',), 'V-scan range, vent multiplier, radio decrypt and the naming gate (wasm)'),
    ('Python', ('.py',), 'the catalog generator, the voice ledger, packager, line-count'),
    ('PowerShell', ('.ps1',), 'the wasm / UBT build'),
    ('HTML', ('.html',), 'the shell'),
    ('CSS', ('.css',), 'none authored — styles live in the shell'),
    ('TOML', ('.toml',), 'polyitch graft config'),
]

NOT_A_LANGUAGE = {
    '.md', '.json', '.ini', '.csv', '.uproject', '.txt',
    '.yml', '.yaml', '.lock', '.map', '.wasm', '.bat',
    '.sh', '.cfg', '.xml', '.svg', '.gitignore', '.editorconfig',
    '.gz', '.br', '.zip', '.png', '.webp', '.mp3', '.ogg',
    '.dll', '.exe', '.lib', '.pdb', '.obj', '.o', '.a', '.wav',
    '.doi', '.doa', '.tld', '.sld', '.gld', '.ndc', '.pax', '.qoi',
    '.dxf', '.plt', '.stl', '.spr', '.wal', '.mdl', '.md2', '.map',
    '.scr', '.pcx', '.tga', '.ppm', '.mac', '.au', '.voc', '.svx',
    '.flac', '.ttf', '.otf', '.ico', '.jpg', '.jpeg', '.gif',
    '.cache', '.tmp', '.log', '.bin', '.dat', '.pyc',
    '.gro', '.mod', '.csproj', '.sln', '.slnx', '.uplugin',
}
DOC_EXT = ('.md',)
DATA_EXT = ('.json', '.ini', '.csv', '.uproject', '.toml')


def claimed_extensions():
    out = set()
    for _n, exts, _d in LANGS:
        out.update(exts)
    return out


def walk():
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS and not d.startswith('.')]
        for fn in filenames:
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, ROOT).replace(os.sep, '/')
            if rel.endswith('.zip') or rel.startswith('Claude ') or rel.startswith('Rosebud '):
                continue
            yield full, rel


def unclaimed_extensions():
    claimed = claimed_extensions()
    found = {}
    for full, rel in walk():
        ext = os.path.splitext(rel)[1].lower()
        if rel in PATH_OVERRIDES:
            continue
        if not ext or ext in claimed or ext in NOT_A_LANGUAGE:
            continue
        found[ext] = found.get(ext, 0) + 1
    return found


def count(path):
    try:
        with open(path, 'rb') as fh:
            return fh.read().count(b'\n') + 1
    except Exception:
        return 0


def gather():
    by_lang = {name: [0, 0] for name, _, _ in LANGS}
    generated = [0, 0]
    docs = [0, 0]
    data = [0, 0]
    skipped_copies = [0, 0]
    ext_to_lang = {}
    for name, exts, _ in LANGS:
        for e in exts:
            ext_to_lang[e] = name
    for full, rel in walk():
        ext = os.path.splitext(rel)[1].lower()
        n = count(full)
        if rel in SYNCED_COPIES:
            skipped_copies[0] += n
            skipped_copies[1] += 1
            continue
        if rel in GENERATED or rel.replace('\\', '/') in GENERATED:
            generated[0] += n
            generated[1] += 1
            continue
        if rel in PATH_OVERRIDES:
            b = by_lang[PATH_OVERRIDES[rel]]
            b[0] += n
            b[1] += 1
            continue
        if ext in ext_to_lang:
            b = by_lang[ext_to_lang[ext]]
            b[0] += n
            b[1] += 1
        elif ext in DOC_EXT:
            docs[0] += n
            docs[1] += 1
        elif ext in DATA_EXT:
            data[0] += n
            data[1] += 1
    return by_lang, generated, docs, data, skipped_copies


def read_version():
    p = os.path.join(ROOT, 'live', 'config.js')
    src = open(p, encoding='utf-8').read()
    m = re.search(r"VERSION:\s*'([^']+)'", src)
    return m.group(1) if m else '?'


def render():
    by_lang, generated, docs, data, copies = gather()
    ver = read_version()
    code_lines = sum(v[0] for v in by_lang.values())
    code_files = sum(v[1] for v in by_lang.values())
    out = []
    out.append('<!-- LINECOUNT:START -->')
    out.append('')
    out.append(f'## Line count — v{ver}')
    out.append('')
    out.append('*Regenerated every version by `tools/linecount.py`, in this spot.*')
    out.append('')
    out.append('| Language | Lines | Files | What it is |')
    out.append('|---|---:|---:|---|')
    for name, _exts, what in LANGS:
        lines, files = by_lang[name]
        if not lines:
            continue
        out.append(f'| **{name}** | {lines:,} | {files} | {what} |')
    out.append('| | | | |')
    out.append(f'| **HAND-WRITTEN CODE** | **{code_lines:,}** | **{code_files}** | every language above |')
    out.append('')
    out.append('| Also in the tree | Lines | Files | |')
    out.append('|---|---:|---:|---|')
    out.append(f'| Generated source | {generated[0]:,} | {generated[1]} | ExodusCatalog.js (the 8x bible) and the splash tally |')
    out.append(f'| Documentation | {docs[0]:,} | {docs[1]} | this roadmap, batch notes |')
    out.append(f'| Data & config | {data[0]:,} | {data[1]} | UE5 CSVs, .uproject, polyitch.toml |')
    out.append('')
    grand = code_lines + generated[0] + docs[0] + data[0]
    out.append(f'**GRAND TOTAL: {grand:,} lines** across {code_files + generated[1] + docs[1] + data[1]} files.')
    out.append('')
    out.append('Not counted: `_playbooks/` (carried copies of the shared DPS playbooks), vendored Three.js via CDN, and packaged zips. The C99 kernel is counted **once** — its synced copy under `ue5/` '
               f'({copies[0]:,} lines) is not double-counted. `live/ExodusCatalog.js` is generated from `tools/gen_exodus_catalog.py` and sits in Generated, not in the hand-written total.')
    out.append('')
    stray = unclaimed_extensions()
    if stray:
        out.append('> ⚠ **UNCOUNTED SOURCE IN THE TREE.** Add a row to `LANGS` in `tools/linecount.py`:')
        out.append('>')
        for ext, n in sorted(stray.items(), key=lambda kv: -kv[1]):
            out.append('> - `%s` — %d file%s' % (ext, n, '' if n == 1 else 's'))
        out.append('')
    out.append('<!-- LINECOUNT:END -->')
    return '\n'.join(out)


def write_js():
    by_lang, generated, docs, data, _copies = gather()
    ver = read_version()
    code_lines = sum(v[0] for v in by_lang.values())
    code_files = sum(v[1] for v in by_lang.values())
    grand = code_lines + generated[0] + docs[0] + data[0]
    rows = []
    for name, _exts, what in LANGS:
        lines, files = by_lang[name]
        if not lines:
            continue
        rows.append((name, lines, files, what))

    def js(t):
        return t.replace('\\', '\\\\').replace("'", "\\'")

    out = []
    out.append('// THE TALLY — GENERATED by tools/linecount.py. Do not hand-edit.')
    out.append("export const TALLY_VERSION = '%s';" % js(ver))
    out.append('export const TALLY_ROWS = [')
    for name, lines, files, what in rows:
        out.append("  { lang: '%s', lines: %d, files: %d, what: '%s' }," % (js(name), lines, files, js(what)))
    out.append('];')
    out.append('export const TALLY_TOTALS = {')
    out.append('  codeLines: %d, codeFiles: %d,' % (code_lines, code_files))
    out.append('  generated: %d, docs: %d, data: %d,' % (generated[0], docs[0], data[0]))
    out.append('  grand: %d,' % grand)
    out.append('  grandFiles: %d,' % (code_files + generated[1] + docs[1] + data[1]))
    out.append('};')
    dest = os.path.join(ROOT, 'live', 'linecount.js')
    with open(dest, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('\n'.join(out) + '\n')
    print('  tally written to live/linecount.js (%d languages)' % len(rows))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--print', dest='just_print', action='store_true')
    args = ap.parse_args()
    block = render()
    if args.just_print:
        print(block)
        return 0
    write_js()
    p = os.path.join(ROOT, 'ROADMAP.md')
    if os.path.isfile(p):
        s = open(p, encoding='utf-8').read()
    else:
        s = '# SPIRACLE: THE TRACHEAL EXODUS\n\n'
    if '<!-- LINECOUNT:START -->' in s:
        s = re.sub(r'<!-- LINECOUNT:START -->.*?<!-- LINECOUNT:END -->',
                   lambda _m: block, s, flags=re.S)
    else:
        lines = s.split('\n')
        at = 0
        for i, ln in enumerate(lines[:20]):
            if ln.startswith('# '):
                at = i + 1
                break
        lines.insert(at, '\n---\n\n' + block + '\n')
        s = '\n'.join(lines)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print(block)
    print('\n-> written into ROADMAP.md')
    return 0


if __name__ == '__main__':
    sys.exit(main())
