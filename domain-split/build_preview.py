#!/usr/bin/env python3
"""Build the domain-independent review copy; never writes production files."""
from __future__ import annotations

import base64
import hashlib
import html
import json
import mimetypes
import re
from pathlib import Path
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
# Exact resources.json from the frozen Lessons checkout used for games proofs.
FROZEN_GAMES_CATALOGUE_SHA256 = 'e2ba70d4b246f9e826321c45cd556f6eebabf01fdea35e170f3818d49b7acb23'
# The independent Play capture job and live Play publisher use different,
# immutable Lessons inputs. Neither must restore an old Planning listing.
FROZEN_PLAY_CATALOGUES = frozenset((
    FROZEN_GAMES_CATALOGUE_SHA256,  # 357d841f, previous publication control
    'ca25c55d3c6ed2b594ead3901c0510b6d394c370ee4bee6110244b43a35dd324',  # e82625ea, Play discovery
    'fca91fb12a8ae291f0a9ace237eb58674e4a2f6d9a92c879a1094913501dee94',  # f717cc8c, Play publication
))
EDUCATION_OVERRIDES = {
    '/Lessons/5 Intervention 10/Lesson_VIR_Intervention.html': 'teacher',
    '/Lessons/5 Intervention 10/Lesson_VIR_Pupil_App.html': 'pupil',
    '/Lessons/LundyLoop/5_staff_training/R_Gate_Calibration_Game.html': 'teacher',
}


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def route_path(value: str) -> str:
    return urlparse(value).path.rstrip("/") or "/"


def image_data(path: str) -> str:
    local = (ROOT / path.lstrip("/")).resolve()
    if not local.is_relative_to(ROOT) or not local.is_file():
        raise ValueError(f"Missing or invalid existing artwork: {path}")
    mime = mimetypes.guess_type(str(local))[0] or "application/octet-stream"
    return f"data:{mime};base64," + base64.b64encode(local.read_bytes()).decode()


def compact(entry: dict) -> dict:
    return {
        "id": entry["id"], "title": entry["title"],
        "description": entry.get("description", ""), "route": entry["route"],
        "category": entry.get("category", ""), "subject": entry.get("subject", ""),
        "pathways": entry.get("pathway", []), "keywords": entry.get("keywords", []),
        "safeForPupils": entry.get("safeForPupils") is True,
    }


def current_lesson_entries(entries: list, lessons: Path) -> list:
    """Refresh lesson discovery while retaining reviewed audience decisions."""
    from urllib.parse import quote, unquote

    def reference(file):
        # Diagnostics must not disclose a withdrawn name or resource address.
        return hashlib.sha256(file.encode('utf-8')).hexdigest()[:12]

    def identity(route):
        return unquote(urlparse(route).path).removesuffix('index.html').rstrip('/') or '/'

    catalogue = (lessons / 'resources.json').read_bytes()
    rows = json.loads(catalogue)
    # Retire the three withdrawn teacher links only in these exact historical inputs.
    # Even a one-byte change must go through the ordinary discovery checks.
    if hashlib.sha256(catalogue).hexdigest() in FROZEN_PLAY_CATALOGUES:
        retired = {row['file'] for row in rows if row.get('type') == 'teacher'
                   and row.get('file', '').startswith('https://')
                   and row['file'].endswith(('/Planning/BUILD', '/Planning/GROW', '/Planning/LAUNCH'))}
        if len(retired) != 3 or sum(row.get('file') in retired for row in rows) != 3:
            raise ValueError('Unexpected number of archived Planning listings')
        rows = [row for row in rows if row.get('file') not in retired]
        entries = [entry for entry in entries if entry['route'] not in retired]
    existing = {identity(e['route']): e for e in entries}
    # Only already reviewed external Planning destinations are admitted.
    planning = {e['route']: e for e in entries
                if re.fullmatch(r'https://github\.com/mattroper1977/Lessons/tree/main/Planning/(?:BUILD|GROW|LAUNCH)', e['route'])}
    result = [e for e in entries if not identity(e['route']).startswith('/Lessons/')
              or e.get('category') == 'game']
    seen = set()
    for row in rows:
        file = row.get('file', '')
        kind = str(row.get('type', '')).lower()
        if not file or kind == 'game':
            continue
        if urlparse(file).scheme:
            if file not in planning or kind != 'teacher':
                raise ValueError('Unreviewed external lesson discovery route: ' + reference(file))
            if file in seen:
                raise ValueError('Duplicate lesson discovery route: ' + reference(file))
            seen.add(file)
            result = [{**e, 'safeForPupils': False} if e['route'] == file else e for e in result]
            continue
        path = Path(file)
        if path.is_absolute() or '..' in path.parts or '\\' in file:
            raise ValueError('Invalid lesson discovery route: ' + reference(file))
        route = '/Lessons/' + quote(file, safe='/')
        key = identity(route)
        if key in seen:
            raise ValueError('Duplicate lesson discovery route: ' + reference(file))
        seen.add(key)
        old = existing.get(key, {})
        title = row.get('title', old.get('title', path.stem))
        text = ' '.join([file, title, row.get('subject', '')])
        pathways = [p for p in ['BUILD', 'GROW', 'LAUNCH']
                    if re.search(r'(?i)(?<![a-z])' + p + r'(?![a-z])', text)]
        # A reviewed teacher-only resource never enters pupil search. Otherwise
        # preserve the existing route's permission, including / and /index.html
        # aliases; new routes require an explicit source opt-in.
        safe = kind != 'teacher' and row.get('safeForPupils') is not False and (
            old.get('safeForPupils') is True or row.get('safeForPupils') is True)
        # Replace an old game-labelled education override rather than retaining
        # it alongside the corrected canonical resource (for example staff CPD).
        result = [e for e in result if identity(e['route']) != key]
        result.append({**old, 'id': old.get('id', 'lesson-' + hashlib.sha256(file.encode()).hexdigest()[:16]),
                       'route': route, 'title': title,
                       'description': row.get('description', row.get('desc', old.get('description', ''))),
                       'subject': row.get('subject', old.get('subject', '')), 'pathway': pathways,
                       'category': 'lesson' if kind in {'lesson', 'interactive lesson'} else 'resource',
                       'safeForPupils': safe})
    return result


def build(lessons: Path | None = None) -> dict:
    config = json.loads((HERE / "config.json").read_text())
    catalogue_path = ROOT / "data/mbm-search-index.json"
    games_path = ROOT / "data/source-manifests/games.json"
    catalogue = json.loads(catalogue_path.read_text())
    entries = catalogue["entries"]
    if lessons is not None:
        entries=current_lesson_entries(entries,lessons)
    shelf = json.loads(games_path.read_text())["games"]
    game_paths = {route_path(e["route"]) for e in entries if e["category"] == "game"}
    game_paths.update(route_path(e["href"]) for e in shelf)
    game_paths.update({"/games", "/Games"})
    mixed_pages = {"page-main-home", "page-discovery-home", "page-apps-hub"}

    def is_game(route: str) -> bool:
        path = route_path(route)
        return (path in game_paths or path.startswith("/Games/")
                or path.startswith("/Lessons/Games/"))

    decisions = []
    learning = []
    for entry in entries:
        from urllib.parse import unquote
        role = EDUCATION_OVERRIDES.get(unquote(urlparse(entry['route']).path))
        if role:
            destination, reason = 'education-candidate', 'authored teaching or staff resource'
            item = compact(entry)
            item['category'] = 'resource'
            item['safeForPupils'] = role == 'pupil'
            learning.append(item)
        elif entry["category"] == "game" or is_game(entry["route"]):
            destination, reason = "games", "game category or game-owned route"
        elif entry["id"] in mixed_pages:
            destination, reason = "review", "mixed hub requires reconstruction or content review"
        else:
            destination, reason = "education-candidate", "non-game discovery record; payload audit still required"
            learning.append(compact(entry))
        decisions.append({"id": entry["id"], "route": entry["route"],
                          "destination": destination, "reason": reason})

    pupils = [e for e in learning if e["safeForPupils"] and e["category"] in {"lesson", "resource"}]
    game_lookup = {route_path(e["route"]): e for e in entries if e["category"] == "game"}
    games = []
    for i, item in enumerate(shelf):
        match = game_lookup.get(route_path(item["href"]), {})
        game = {"id": match.get("id", f"shelf-{i}"), "title": item["title"],
                "description": item.get("desc", ""), "route": item["href"],
                "subject": item.get("tag", ""), "keywords": match.get("keywords", []),
                "category": "game", "pathways": [], "image": item.get("art", ""),
                # Play-shelf presentation layer (UX2 C1): the canonical shelf's
                # optional displayTitle/series keys and its featured flag travel
                # with the row so the Play builder can read them; absent keys
                # stay absent rather than becoming empty strings.
                "featured": item.get("featured") is True}
        for optional in ("displayTitle", "series"):
            if isinstance(item.get(optional), str) and item[optional].strip():
                game[optional] = item[optional]
        games.append(game)

    # Homepage copy is concise; the canonical shelf and game payloads stay intact.
    short_copy = json.loads((HERE / "game-home-copy.json").read_text())["games"]
    shelf_routes = {urlparse(game["route"]).path for game in games}
    if not set(short_copy).issubset(shelf_routes):
        raise ValueError("Homepage copy references a game outside the canonical shelf")
    for game in games:
        route = urlparse(game['route']).path
        if route in short_copy:
            game['title'], game['subject'], game['description'] = short_copy[route]
        else:
            game['title'] = re.sub(r'^(?:NEW[ ·—:]+)', '', game['title'])
            game['title'] = re.sub(r'\s*[—·]\s*V[456].*$', '', game['title'])
            description = game['description'].split('. ')[0].strip()
            if len(description) > 190:
                description = description[:187].rsplit(' ', 1)[0].rstrip(',;— ') + '…'
            elif description and description[-1] not in '.!?…':
                description += '.'
            game['description'] = description

    # The three established editorial features from the 2026-09-05 preview;
    # this is a design selection, not a copy of the current games population.
    featured_routes = ["/apexkick/", "/voxel/", "/Lessons/Games/Axiom_Shift.html"]
    featured = []
    for route in featured_routes:
        match = next((e for e in games if route_path(e["route"]) == route_path(route)), None)
        if match:
            original = next(e for e in shelf if route_path(e["href"]) == route_path(route))
            art = original.get("art") or game_lookup.get(route_path(route), {}).get("image")
            if art:
                featured.append({**match, "image": image_data(art)})

    external_routes = sorted({e["route"] for e in learning if e["route"].startswith("https://github.com/mattroper1977/Lessons/tree/main/Planning/")})
    data = {"education": learning, "pupils": pupils, "games": games, "externalRoutes": external_routes,
            "sourceOrigin": config["source_origin"], "science": config["science_pathways"]}
    template = (HERE / "preview-template.html").read_text()
    substitutions = {
        "@@CATALOGUE@@": json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
        "@@MARK@@": image_data("/assets/brand/approved-mark.jpg"),
        "@@HERO_MARK@@": image_data("/assets/brand/approved-mark.jpg"),
        "@@EMBER_ART@@": image_data("/assets/cards/emberwild.svg"),
        "@@LESSON_ART@@": image_data("/images/lesson-hub-card.webp"),
        "@@ART_STUDIO@@": image_data("/assets/video/poster-art.webp"),
        "@@ASDAN_ART@@": image_data("/assets/video/poster-asdan.webp"),
        "@@GAME_CARDS@@": "".join(
            '<a class="feature-card live-link" href="' + html.escape(config["source_origin"] + item["route"], quote=True)
            + '" target="_blank" rel="noopener"><img src="' + item["image"]
            + '" width="450" height="280" alt="" loading="lazy"><div><p class="eyebrow">'
            + html.escape(item["subject"]) + '</p><h3>' + html.escape(item["title"])
            + '</h3><p>' + html.escape(item['description']) + '</p><span class="text-link">Play on the current site ↗</span></div></a>' for item in featured
        ),
        "@@SHELF_COUNT@@": str(len(games)),
    }
    for marker, value in substitutions.items():
        if marker not in template:
            raise ValueError(f"Missing template marker: {marker}")
        template = template.replace(marker, value)
    if re.search(r"@@[A-Z_]+@@", template):
        raise ValueError("Unresolved template placeholder")
    (HERE / "preview.html").write_text(template)

    counts = {name: sum(e["destination"] == name for e in decisions)
              for name in ["games", "education-candidate", "review"]}
    review = {
        "status": "DESIGN_PREVIEW_ONLY", "config": config,
        "source_hashes": {"search_index_sha256": digest(catalogue_path),
                          "games_shelf_sha256": digest(games_path)},
        "populations": {"discovery_records": len(entries), "route_decisions": len(decisions),
                        **counts, "pupil_search_records": len(pupils), "games_shelf_records": len(games)},
        "limitations": ["Discovery inventory is not a complete published-file inventory.",
                        "Education candidates still need payload and dependency review.",
                        "Preview links deliberately open the current mixed production domain.",
                        "Second domain, hosting setup, full migration and live/browser verification are pending."],
        "preview_sha256": digest(HERE / "preview.html"), "route_decisions": decisions,
    }
    (HERE / "review.json").write_text(json.dumps(review, ensure_ascii=False, indent=2) + "\n")
    return review


if __name__ == "__main__":
    print(json.dumps(build()["populations"], indent=2))
