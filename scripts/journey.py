"""Install the desert journey into journey/, with the head a public page needs.

    python scripts/journey.py <bundle.zip>

The journey is built and checked in its own private project; <bundle.zip> is the preview archive its release
step writes: exactly the files its index.html loads, nothing else. journey/ is replaced whole (a file the new
bundle lacks is removed), then:

- journey/index.html loses its noindex (the journey is the homepage) and gains a canonical address and the
  link-preview tags every page someone might paste carries;
- the journey's rooms (arcade.html, ship.html, invention.html: its copies of the site's own arcade, starship and
  talk) gain noindex, so a search finds the site's own pages;
- journey/Samuel_Bates_CV.pdf becomes the site's CV.

tests/journey.test.mjs checks the result. See DEV-NOTES.md, "The front door is the desert journey".
"""
import re
import shutil
import sys
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'journey'
SITE = 'https://desertcache.github.io/portfolio/'
NOINDEX = '<meta name="robots" content="noindex,nofollow">'
HEAD = f'''<link rel="canonical" href="{SITE}journey/">
<!-- Link previews (LinkedIn, Slack, iMessage). og:image must be an absolute URL. -->
<meta property="og:type" content="profile">
<meta property="og:site_name" content="Samuel Bates">
<meta property="og:title" content="Samuel Bates \u00b7 AI Solutions Manager in Phoenix">
<meta property="og:description" content="From emergency response to production AI at DoorDash: a day in the Arizona desert, one chapter at a time.">
<meta property="og:url" content="{SITE}journey/">
<meta property="og:image" content="{SITE}assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A painted sunrise over Camelback Mountain in Phoenix. Hey, I’m Sam. I build AI at DoorDash. And the occasional spaceship.">
<meta name="twitter:card" content="summary_large_image">'''
ROOMS = ['arcade.html', 'ship.html', 'invention.html']
PRIVATE = re.compile(r"(?i:c:[/\\]+users[/\\]+)|gh[pousr]_\w{30,}|sk-[\w-]{36,}|-----BEGIN [A-Z ]*PRIVATE KEY|\bAKIA[A-Z0-9]{16}\b")


def members(z):
    """Every file in the archive, refusing any name that could land outside journey/."""
    names = []
    for info in z.infolist():
        if info.is_dir():
            continue
        p = PurePosixPath(info.filename)
        if p.is_absolute() or '..' in p.parts or ':' in info.filename or '\\' in info.filename:
            raise SystemExit(f'refused: {info.filename} would land outside journey/')
        names.append(info.filename)
    return names


def edit(path, old, new):
    text = path.read_text(encoding='utf8')
    if text.count(old) != 1:
        raise SystemExit(f'{path.relative_to(ROOT)}: expected one {old!r}, found {text.count(old)}')
    path.write_text(text.replace(old, new), encoding='utf8', newline='')


def main(bundle):
    with zipfile.ZipFile(bundle) as z:
        names = members(z)
        if 'index.html' not in names or not set(ROOMS) <= set(names):
            raise SystemExit('not the journey\'s bundle: index.html or a room is missing')
        if DEST.exists():
            shutil.rmtree(DEST)
        DEST.mkdir()
        for name in names:
            target = DEST / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(z.read(name))
    edit(DEST / 'index.html', NOINDEX, HEAD)
    for room in ROOMS:
        text = (DEST / room).read_text(encoding='utf8')
        found = re.search(r'<meta charset="utf-8"\s*/?>', text, flags=re.I)
        if not found:
            raise SystemExit(f'journey/{room}: no charset tag to follow')
        edit(DEST / room, found.group(0), found.group(0) + '<meta name="robots" content="noindex">')
    shutil.copyfile(ROOT / 'Samuel_Bates_CV.pdf', DEST / 'Samuel_Bates_CV.pdf')
    for f in DEST.rglob('*'):
        if f.suffix in ('.html', '.js', '.css', '.txt') and PRIVATE.search(f.read_text(encoding='utf8', errors='replace')):
            raise SystemExit(f'journey/{f.relative_to(DEST).as_posix()}: a private path or a key')
    size = sum(f.stat().st_size for f in DEST.rglob('*') if f.is_file())
    print(f'journey/: {len(names)} files, {size / 1e6:.1f} MB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
