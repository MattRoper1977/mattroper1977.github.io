"""Check the frozen games input with --lessons PATH to its Lessons checkout."""
import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse

from build_preview import FROZEN_GAMES_CATALOGUE_SHA256, ROOT, current_lesson_entries


def check(catalogue: bytes) -> None:
    assert hashlib.sha256(catalogue).hexdigest() == FROZEN_GAMES_CATALOGUE_SHA256
    entries = json.loads((ROOT / 'data/mbm-search-index.json').read_bytes())['entries']
    rows = json.loads(catalogue)
    retired = [row for row in rows if urlparse(row['file']).scheme]
    assert len(retired) == 3 and all(r['type'] == 'teacher' for r in retired)
    assert {r['file'].split('/')[-1] for r in retired} == {'BUILD', 'GROW', 'LAUNCH'}
    assert all('/Planning/' in r['file'] for r in retired)
    remaining = [row for row in rows if row not in retired]

    with TemporaryDirectory() as directory:
        root = Path(directory)

        def discover(data):
            (root / 'resources.json').write_bytes(data)
            return current_lesson_entries(entries, root)

        def reject(data, reason):
            try:
                discover(data)
            except ValueError as exc:
                assert str(exc).startswith(reason), 'Unexpected discovery failure'
            else:
                raise AssertionError('Unsafe catalogue accepted')

        result = discover(catalogue)
        assert result == discover(json.dumps(remaining).encode()), 'Unrelated discovery change'
        assert not any(e['route'] == r['file'] for e in result for r in retired)
        external = 'Unreviewed external lesson discovery route'
        reject(catalogue + b' ', external)
        added = {**retired[0], 'file': retired[0]['file'] + '/unreviewed'}
        reject(json.dumps([added, *rows]).encode(), external)
        for row in retired:
            reject(json.dumps([row]).encode(), external)
        local = next(r for r in remaining if r.get('file') and r['type'].lower() != 'game')
        reject(json.dumps([local, local]).encode(), 'Duplicate lesson discovery route')
        reject(json.dumps([{**local, 'file': '../private.html'}]).encode(), 'Invalid lesson discovery route')

    print(json.dumps({'result': 'PASS', 'retired': len(retired), 'retainedRows': len(remaining),
                      'discoveryEntries': len(result), 'rejectedControls': len(retired) + 4}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lessons', type=Path, required=True)
    check((parser.parse_args().lessons / 'resources.json').read_bytes())
