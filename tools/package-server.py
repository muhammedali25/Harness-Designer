"""Sunucu paketini aynı girdilerden aynı SHA-256 ile üretir (Python çekirdeği)."""
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / 'app/package.json').read_text(encoding='utf-8'))['version']
if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*)?', VERSION):
    raise ValueError('Geçersiz sürüm')
DEST = ROOT / 'dagitim'
PREFIX = f'harness-designer-v{VERSION}'
ARCHIVE = DEST / f'{PREFIX}-sunucu.tar.gz'
ZIP_ARCHIVE = DEST / f'{PREFIX}-sunucu.zip'
entries = {}
for source in sorted((ROOT / 'app/src/renderer').rglob('*')):
    if source.is_file():
        if source.is_symlink() or source.name.startswith('.env') or source.suffix in ('.db', '.log'):
            raise ValueError(f'Pakete alınamaz: {source}')
        entries['uygulama/' + source.relative_to(ROOT / 'app/src/renderer').as_posix()] = source.read_bytes()
for name in ('sunucu.js', 'veritabani.js', 'yetki.js', 'auth.js', 'kullanici.js', 'kutuphane.js',
             'ldap-dogrula.py', 'BENIOKU.md', '.env.example'):
    entries['sunucu/' + name] = (ROOT / 'sunucu' / name).read_bytes()
for name in ('harness.service', 'nginx-kablaj-altdizin.conf'):
    entries['sunucu-ornekleri/' + name] = (DEST / 'sunucu-ornekleri' / name).read_bytes()
entries['KURULUM.md'] = (DEST / 'KURULUM.md').read_bytes()
entries['DEGISIKLIKLER.md'] = (ROOT / f'dokumanlar/DEGISIKLIKLER-{VERSION}.md').read_bytes()
for name in (f'DOGRULAMA-{VERSION}.json', f'TEST-SONUCLARI-{VERSION}.log'):
    entries[name] = (ROOT / 'dokumanlar' / name).read_bytes()
for name in (f'DENETIM-PROMPTU-{VERSION}.md', f'DENETIM-RAPORU-{VERSION}.md',
             f'KONTAK-{VERSION}.png', f'KONEKTOR-SECICI-{VERSION}.md', f'KONEKTOR-SECICI-{VERSION}.png',
             f'MONTAJ-CIZIMI-{VERSION}.md', f'MONTAJ-CIZIMI-{VERSION}.png', f'MONTAJ-ELLE-YERLESIM-{VERSION}.png',
             f'DEMET-KAPLAMA-{VERSION}.png', f'UC-SOYMA-{VERSION}.png',
             f'IS-AKISI-DENETIMI-{VERSION}.md', f'BAGLANTI-IZI-{VERSION}.png', f'BAGLANTI-IZI-{VERSION}.gif', f'DENETCI-{VERSION}.png', f'SAG-TIK-{VERSION}.png',
             f'KUTUPHANE-DENETIM-{VERSION}.md', f'KUTUPHANE-DENETIM-{VERSION}.html',
             f'KUTUPHANE-DENETIM-{VERSION}.json', f'KUTUPHANE-KAYNAK-ERISIM-{VERSION}.json'):
    source = ROOT / 'dokumanlar' / name
    if source.is_file():
        entries[name] = source.read_bytes()
for name in ('KUTUPHANE-XML.md', 'MAH-PROJE-DOSYASI.md'):
    entries[name] = (ROOT / 'dokumanlar' / name).read_bytes()
entries['wirex-kutuphane.xml'] = (DEST / f'wirex-kutuphane-v{VERSION}.xml').read_bytes()
validation = json.loads((ROOT / f'dokumanlar/DOGRULAMA-{VERSION}.json').read_text(encoding='utf-8'))
if validation['version'] != VERSION or validation['exitCode'] != 0:
    raise ValueError('Bu sürüm için başarılı test kanıtı yok')
entries['SURUM.txt'] = (f'WIREx Harness Designer {VERSION}\n'
    f"Doğrulama: Node {validation['node']} / {validation['platform']}, {validation['suites']} paket, {validation['passedChecks']} başarılı kontrol.\n"
    f"JavaScript sözdizimi: {validation['syntaxFiles']} dosya geçti. Canlı dağıtım yapılmadı.\n"
    'SQLite göç: 3 (kurtarma tablosu). Yeni ortam ayarı yok.\n'
    'SHA-256: İçerik dosyaları SHA256SUMS.txt ile doğrulanır.\n'
    'Her arşivin SHA-256 değeri kendi .sha256 dosyasında ve dıştaki SURUM.txt dosyasındadır.\n').encode('utf-8')
entries['SHA256SUMS.txt'] = ''.join(
    f'{hashlib.sha256(data).hexdigest()}  {name}\n' for name, data in sorted(entries.items())
).encode('utf-8')
DEST.mkdir(exist_ok=True)
with ARCHIVE.open('wb') as raw:
    with gzip.GzipFile(filename='', mode='wb', fileobj=raw, mtime=0) as gz:
        with tarfile.open(mode='w', fileobj=gz, format=tarfile.USTAR_FORMAT) as tar:
            for name, data in sorted(entries.items()):
                info = tarfile.TarInfo(f'{PREFIX}/{name}')
                info.size = len(data)
                info.mode = 0o644
                info.mtime = info.uid = info.gid = 0
                info.uname = info.gname = ''
                tar.addfile(info, io.BytesIO(data))
with zipfile.ZipFile(ZIP_ARCHIVE, 'w') as zip_archive:
    for name, data in sorted(entries.items()):
        info = zipfile.ZipInfo(f'{PREFIX}/{name}')
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        zip_archive.writestr(info, data, zipfile.ZIP_DEFLATED, compresslevel=9)

hash_lines = []
for archive in (ARCHIVE, ZIP_ARCHIVE):
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    line = f'{digest}  {archive.name}\n'
    archive.with_suffix(archive.suffix + '.sha256').write_text(line, encoding='utf-8', newline='\n')
    hash_lines.append(line)
    print(f'{len(entries)} dosya, {archive.stat().st_size} bayt\n{line}', end='')
(DEST / 'SURUM.txt').write_text(entries['SURUM.txt'].decode('utf-8') + '\n' + ''.join(hash_lines),
                               encoding='utf-8', newline='\n')
