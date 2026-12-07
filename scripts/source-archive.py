"""Reproducible source snapshots. Never archive the workspace recursively."""
import gzip
import io
import pathlib
import subprocess
import sys
import tarfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIRECTORIES = {'apps', 'packages', 'scripts', 'tests', 'supabase', 'docs', 'design-system'}
ROOT_FILES = {'README.md', 'package.json', 'package-lock.json', 'tsconfig.json',
              'eslint.config.js', 'playwright.config.ts', 'render.yaml', '.gitignore', '.env.example'}
FORBIDDEN = {'.git', '.bimasa', '.aws', '.codex', '.agents', '.serena', 'node_modules',
             'dist', '__MACOSX', '.DS_Store', '.playwright-mcp', 'test-results',
             'playwright-report', '.cache', 'coverage', '__pycache__'}
EXTENSIONS = {'.key', '.pem', '.p12', '.pfx', '.log', '.dump', '.backup', '.zip', '.gz', '.tgz'}


def allowed(name):
    path = pathlib.PurePosixPath(name)
    return (not path.is_absolute() and '..' not in path.parts and
            (name in ROOT_FILES or (len(path.parts) > 1 and path.parts[0] in DIRECTORIES)) and
            not FORBIDDEN.intersection(path.parts) and
            all(not part.startswith('.env') or name == '.env.example' for part in path.parts) and
            path.suffix.lower() not in EXTENSIONS and
            not any(part.startswith('._') for part in path.parts))


def verify(filename):
    with tarfile.open(filename, 'r:gz') as archive:
        names = set()
        for member in archive:
            if not member.isfile() or not allowed(member.name) or member.name in names:
                raise ValueError('Archive contains a forbidden or duplicate member')
            names.add(member.name)
        if not {'package.json', 'package-lock.json', 'README.md'}.issubset(names):
            raise ValueError('Archive is missing required source files')
    return len(names)


def create(filename):
    tracked = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT)
    names = sorted({name.decode() for name in tracked.split(b'\0') if name and allowed(name.decode())})
    # Reject links, including links in parent directories, before reading any bytes.
    for name in names:
        path = ROOT / name
        if any(parent.is_symlink() for parent in [path, *path.parents] if parent != ROOT.parent):
            raise ValueError('Source archive cannot contain symbolic links')
    with open(filename, 'xb') as output:
        with gzip.GzipFile(filename='', fileobj=output, mode='wb', mtime=0) as compressed:
            with tarfile.open(fileobj=compressed, mode='w', format=tarfile.USTAR_FORMAT) as archive:
                for name in names:
                    path = ROOT / name
                    if not path.is_file():
                        continue
                    data = path.read_bytes()
                    info = tarfile.TarInfo(name)
                    info.size = len(data)
                    info.mode = 0o755 if path.stat().st_mode & 0o111 else 0o644
                    archive.addfile(info, io.BytesIO(data))
    return verify(filename)


if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[1] not in {'create', 'verify'}:
        raise SystemExit('Usage: python3 scripts/source-archive.py create|verify /absolute/path/source.tar.gz')
    count = create(sys.argv[2]) if sys.argv[1] == 'create' else verify(sys.argv[2])
    print(f'Verified {count} source files')
