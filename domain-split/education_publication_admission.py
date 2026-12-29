#!/usr/bin/env python3
"""Fail closed on every unreviewed publication file; preserve semantic gates."""
from __future__ import annotations
import argparse
import hashlib
import json
import re
from io import BytesIO
from pathlib import Path, PurePosixPath
from zipfile import BadZipFile, ZipFile

HERE = Path(__file__).resolve().parent
REGISTRY = HERE / 'education-publication-admission.json'
TREES = ('education-site', 'education-lessons', 'education-apps')
# Data/CSS are included because an already admitted script can consume them.
# Native teaching-pack binaries and media retain their existing gates AND exact admission.
REVIEWED = {'.html', '.htm', '.js', '.mjs', '.wasm', '.svg', '.json', '.webmanifest',
            '.css', '.xml', '.txt', '.bin', '.map', '.md', '.csv'}
INERT = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf',
         '.mp4', '.webm', '.mp3', '.wav', '.ogg', '.pdf', '.zip', '.docx', '.pptx', '.xlsx', '.sb3'}
SPECIAL = {'.nojekyll', 'CNAME', 'LICENSE'}


# GROW Computing projects reviewed in Site #952, rechecked against Lessons
# 40873f49. These Git object IDs do not replace the publication SHA-256 registry.
GROW_PROJECTS = {
    # Week 01 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_01/Scratch_Projects/W01_Start.sb3': 'b3dd4d4e510563251c3863ce7c1f1932d207c798',
    'ICT/Teaching_Packs/GROW_Computing/Week_01/Teacher_Only/W01_Teacher_Model.sb3': 'a59c506e118be38923a33cafbb7dd3fc0faf2c6d',
    # Week 02 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_02/Scratch_Projects/W02_Bug_Hunt.sb3': '623e0af22d7e121775dcce8d2fd4e1fae5c0dffb',
    'ICT/Teaching_Packs/GROW_Computing/Week_02/Scratch_Projects/W02_Recovery_Horizontal.sb3': '02fd5002ee33d5c388c5d5b6567582b089971b66',
    'ICT/Teaching_Packs/GROW_Computing/Week_02/Scratch_Projects/W02_Start.sb3': 'fd8fa39df69ec7b82417e24a5822518effc13789',
    'ICT/Teaching_Packs/GROW_Computing/Week_02/Teacher_Only/W02_Teacher_Model.sb3': '90e676e276406f9e49c7655c15e948f5811fb1a7',
    # Week 03 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_03/Scratch_Projects/W03_Blank.sb3': '81e4475b4e12c4c0bfac069177fcf324d47823ca',
    'ICT/Teaching_Packs/GROW_Computing/Week_03/Teacher_Only/W03_Teacher_Model.sb3': '6316ff446fba7d231b387516fbd090001e9d2544',
    # Week 04 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_04/Scratch_Projects/W04_Bug_Hunt.sb3': '298713e69b223a44bc3af7f2a314110b31a8fe83',
    'ICT/Teaching_Packs/GROW_Computing/Week_04/Scratch_Projects/W04_Recovery_No_Controls.sb3': '6316ff446fba7d231b387516fbd090001e9d2544',
    'ICT/Teaching_Packs/GROW_Computing/Week_04/Teacher_Only/W04_Teacher_Model.sb3': '78490ce3b111df90a1934ca80044be07eebaf173',
    # Week 05 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_05/Scratch_Projects/W05_Bug_Hunt.sb3': '43def87dcf5d6f9c48ab1e2397c1762ae004d6a7',
    'ICT/Teaching_Packs/GROW_Computing/Week_05/Scratch_Projects/W05_Recovery_Controls.sb3': '78490ce3b111df90a1934ca80044be07eebaf173',
    'ICT/Teaching_Packs/GROW_Computing/Week_05/Teacher_Only/W05_Teacher_Model.sb3': '9408638090a125fe285836820b16b509bd23ec84',
    # Week 06 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_06/Scratch_Projects/W06_Bug_Hunt.sb3': '0dc7b646fb154a3e21054cb4cc288bdc98a6078e',
    'ICT/Teaching_Packs/GROW_Computing/Week_06/Scratch_Projects/W06_Recovery_Collision.sb3': '9408638090a125fe285836820b16b509bd23ec84',
    'ICT/Teaching_Packs/GROW_Computing/Week_06/Teacher_Only/W06_Teacher_Model.sb3': '05aebb9ebd544a57265be2f5d3a60c1c13304254',
    # Week 07 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_07/Scratch_Projects/W07_Bug_Hunt.sb3': 'f4837c40338769a87af705c596741ee7ef062db7',
    'ICT/Teaching_Packs/GROW_Computing/Week_07/Scratch_Projects/W07_Recovery_Win.sb3': 'c03d0110badb722abb7eeccfef748b3b736b51c0',
    'ICT/Teaching_Packs/GROW_Computing/Week_07/Teacher_Only/W07_Teacher_Model.sb3': '57568c5ca606701cb86a3d029c2c548140c88893',
    # Week 08 · Expected project blobs verified against Lessons 40873f49 on 2026-12-29.
    'ICT/Teaching_Packs/GROW_Computing/Week_08/Scratch_Projects/W08_Bug_Hunt.sb3': '22b7fb0b6c6ffe01b58c387f3b7a5e67aca65f1a',
    'ICT/Teaching_Packs/GROW_Computing/Week_08/Scratch_Projects/W08_Recovery_Challenge.sb3': '57568c5ca606701cb86a3d029c2c548140c88893',
    'ICT/Teaching_Packs/GROW_Computing/Week_08/Teacher_Only/W08_Teacher_Model.sb3': '57568c5ca606701cb86a3d029c2c548140c88893',
}


def check_grow_project(relative, content):
    """Only inspect the archive after matching the reviewed Git object."""
    blob = hashlib.sha1(b'blob %d\0' % len(content) + content, usedforsecurity=False)
    if GROW_PROJECTS.get(relative) != blob.hexdigest():
        raise ValueError('Unreviewed GROW project or changed bytes: ' + relative)
    _check_grow_archive(relative, content)


def _check_grow_archive(relative, content):
    """These specific projects use SVG costumes and no extensions."""
    try:
        with ZipFile(BytesIO(content)) as archive:
            names = archive.namelist()
            if len(names) != len(set(names)):
                raise ValueError('Duplicate Scratch member: ' + relative)
            project = json.loads(archive.read('project.json'), object_pairs_hook=pairs)
            assets = set()
            for target in project['targets']:
                for item in target['costumes'] + target['sounds']:
                    name = item['md5ext']
                    if (item['dataFormat'] != 'svg' or name != item['assetId'] + '.svg'
                            or not re.fullmatch(r'[0-9a-f]{32}\.svg', name)):
                        raise ValueError('Unexpected Scratch asset reference: ' + relative)
                    assets.add(name)
            if not assets or project['extensions'] != [] or set(names) != assets | {'project.json'}:
                raise ValueError('Unexpected Scratch project members or extensions: ' + relative)
            for name in assets:
                # Scratch names costumes by MD5. Exact publication approval is separate.
                if hashlib.md5(archive.read(name), usedforsecurity=False).hexdigest() + '.svg' != name:
                    raise ValueError('Changed Scratch asset: ' + relative)
    except (BadZipFile, KeyError, TypeError) as exc:
        raise ValueError('Invalid Scratch archive: ' + relative) from exc


def pairs(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError('Duplicate admission key: '+key)
        result[key] = value
    return result


def valid_path(value):
    path = PurePosixPath(value)
    if not value or path.is_absolute() or str(path) != value or '\\' in value or any(p in {'.', '..'} for p in path.parts) or any(ord(c)<32 for c in value):
        raise ValueError('Invalid admission path: '+repr(value))


def census(tree):
    if not tree.is_dir() or tree.is_symlink():
        raise ValueError('Missing or linked publication tree: '+str(tree))
    result = {}
    for file in sorted(tree.rglob('*')):
        if file.is_symlink():
            raise ValueError('Symlink in publication: '+str(file))
        if not file.is_file():
            continue
        relative = file.relative_to(tree).as_posix()
        valid_path(relative)
        suffix = file.suffix.lower()
        if suffix not in REVIEWED | INERT and file.name not in SPECIAL:
            raise ValueError('Unclassified publication file: '+str(file))
        # A suffix is not a safety boundary: scripts or data can be disguised
        # as media/native files. Every emitted path and byte needs approval.
        content = file.read_bytes()
        if tree.name == 'education-lessons' and relative in GROW_PROJECTS:
            check_grow_project(relative, content)
        result[relative] = hashlib.sha256(content).hexdigest()
        del content
    if not any(Path(p).suffix.lower() in {'.html', '.htm'} for p in result):
        raise ValueError('No HTML routes in publication: '+str(tree))
    return result


def load_registry(path=REGISTRY):
    registry = json.loads(path.read_text(), object_pairs_hook=pairs)
    if registry.get('schemaVersion') != 1 or set(registry.get('trees', {})) != set(TREES):
        raise ValueError('Unsupported or incomplete education admission registry')
    for name, files in registry['trees'].items():
        if not files:
            raise ValueError('Empty admission tree: '+name)
        for path, digest in files.items():
            valid_path(path)
            # HC4 §3.3 / §4: a path may carry a TRANSITION PAIR — exactly two
            # reviewed digests, the byte-state on the owning repository's main
            # today and the reviewed byte-state its pending PR will land — so a
            # cross-repository change can be admitted before and after that
            # PR merges without a lockstep publication. Never more than two,
            # never a wildcard; both digests are reviewed in the same diff.
            validate_digest_set(name, path, digest)
    return registry


def validate_digest_set(name, path, digest):
    candidates = digest if isinstance(digest, list) else [digest]
    if not 1 <= len(candidates) <= 2 or len(set(candidates)) != len(candidates):
        raise ValueError('Invalid reviewed digest set: '+name+'/'+path)
    # HC5 §1: an ARRIVING path — exactly one reviewed digest plus the
    # literal ARRIVING — is a file the owning repository's main now
    # carries but this repository's own pinned source checkout predates.
    # A build from the older source may lack it (never CHANGED, never
    # UNREVIEWED); a build that has it must match the one digest exactly.
    # Drop the marker when the pinned source moves past the arrival.
    if ARRIVING in candidates and len(candidates) != 2:
        raise ValueError('ARRIVING needs exactly one reviewed digest beside it: '+name+'/'+path)
    for item in candidates:
        if item == ARRIVING:
            continue
        if not isinstance(item, str) or not re.fullmatch('[0-9a-f]{64}', item):
            raise ValueError('Invalid reviewed digest: '+name+'/'+path)


ARRIVING = 'ARRIVING'


def admitted(expected):
    return {d for d in (expected if isinstance(expected, list) else [expected]) if d != ARRIVING}


def may_be_absent(expected):
    return isinstance(expected, list) and ARRIVING in expected


def verify_tree(tree, name, registry):
    return verify_tree_census(census(tree), name, registry)


def verify_tree_census(actual, name, registry):
    expected = registry['trees'][name]
    problems = []
    for path in sorted(set(expected) | set(actual)):
        if path not in expected:
            problems.append('UNREVIEWED '+name+'/'+path)
        elif path not in actual:
            if not may_be_absent(expected[path]):
                problems.append('MISSING '+name+'/'+path)
        elif actual[path] not in admitted(expected[path]):
            problems.append('CHANGED '+name+'/'+path)
    if problems:
        raise ValueError('Education file admission blocked publication:\n'+'\n'.join(problems))
    return {'tree': name, 'reviewedFiles': len(actual),
            'htmlRoutes': sum(Path(p).suffix.lower() in {'.html', '.htm'} for p in actual)}


def verify(output, registry_path=REGISTRY):
    registry = load_registry(registry_path)
    return [verify_tree(output/name, name, registry) for name in TREES]


def propose(output, destination, source_notes):
    # Explicit proposal only. Neither deploy nor verification calls this path.
    if destination.resolve() == REGISTRY.resolve():
        raise ValueError('Write a separate proposal; the committed registry requires a reviewed diff')
    proposal = {'schemaVersion': 1,
                'scope': 'Exact all-file publication admission; semantic route classification remains a separate gate',
                'reviewSources': source_notes,
                'trees': {name: census(output/name) for name in TREES}}
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(proposal, ensure_ascii=False, indent=2)+'\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=HERE/'output')
    parser.add_argument('--registry', type=Path, default=REGISTRY)
    parser.add_argument('--proposal', type=Path)
    parser.add_argument('--review-source', action='append', default=[])
    args = parser.parse_args()
    if args.proposal:
        if not args.review_source:
            parser.error('A proposal needs explicit reviewed source identities')
        propose(args.output, args.proposal, args.review_source)
        print('PROPOSAL ONLY — not an approval:', args.proposal)
    else:
        print(json.dumps({'status': 'PASS', 'publications': verify(args.output, args.registry)}, indent=2))


if __name__ == '__main__':
    main()
