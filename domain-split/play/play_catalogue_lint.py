#!/usr/bin/env python3
"""
play_catalogue_lint.py — Read-only linter for the Play shelf JSON (domain-split/play/shelf.json).

Written for Made by Matt; the plain-words, placeholder, time badge and blurb checks were
added when it became a Play build check (29 Nov 2026).

Standard library only (Python 3.9+). Zero file writes to target inputs,
zero network requests.

Usage:
  python3 play_catalogue_lint.py catalogue.json
  python3 play_catalogue_lint.py catalogue.json --repo-root .
  python3 play_catalogue_lint.py catalogue.json --counts-only
  python3 play_catalogue_lint.py catalogue.json --json
  python3 play_catalogue_lint.py --selftest
"""

from __future__ import annotations

import argparse
import dataclasses
import hashlib
import json
import os
import re
import sys
import tempfile
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple

DEFAULT_ALLOWED_TAGS: Tuple[str, ...] = (
    "calm",
    "fast",
    "thinky",
    "together",
    "passport",
)

ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
# Matches words containing letters/digits, keeping internal hyphens/en-dashes/apostrophes together
WORD_RE = re.compile(r"[A-Za-z0-9]+(?:['’\-–][A-Za-z0-9]+)*")
HTML_TAG_RE = re.compile(r"<[A-Za-z/!][^>]*>")

# Plain words on pupil-facing copy: technical jargon and version badges are refused
# here. Scanned over hook, first30, blurb, time and meta. The names rule's list
# (devices, platforms, products, exam boards, AI models) is deliberately NOT kept
# in source: pass it with --terms-file (one term per line, from an untracked file)
# or the PLAY_NAMES_TERMS_FILE environment variable, and it is checked the same way.
BANNED_TERMS: Tuple[str, ...] = (
    "WebGL", "WebGL2", "LAN", "Hz", "W-prime", "WASD", "MBM4",
    "V3", "V4", "V5", "V6", "AAA",
)


def _terms_re(terms: Sequence[str]) -> Optional["re.Pattern[str]"]:
    terms = [t.strip() for t in terms if t.strip()]
    if not terms:
        return None
    return re.compile(
        r"(?<![A-Za-z0-9])(?:" + "|".join(re.escape(t) for t in sorted(terms, key=len, reverse=True)) + r")(?![A-Za-z0-9])",
        re.IGNORECASE,
    )


BANNED_RE = _terms_re(BANNED_TERMS)
_EXTRA_RE: Optional["re.Pattern[str]"] = None


def set_extra_terms(terms: Sequence[str]) -> None:
    """Add the names-rule terms (kept out of source) to the banned-term scan."""
    global _EXTRA_RE
    _EXTRA_RE = _terms_re(terms)


def load_terms_file(path: Path) -> List[str]:
    return [ln.strip() for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.lstrip().startswith("#")]


# Hz also caught when glued to a number ("120Hz").
BANNED_GLUED_RE = re.compile(r"\d\s*Hz\b", re.IGNORECASE)
TODO_RE = re.compile(r"\b(?:TODO|TBD|FIXME|XXX)\b", re.IGNORECASE)
TIME_RE = re.compile(r"^(?:\d+(?:–\d+)? min|\d+\+ min|No time limit|Whole-class session)$")
BLURB_MAX_LEN = 220

HOOK_MIN_WORDS = 5
HOOK_MAX_WORDS = 7
FIRST30_REQUIRED_STEPS = 3
FIRST30_WARN_LEN = 110


@dataclasses.dataclass(frozen=True)
class Finding:
    severity: str  # "ERROR" or "WARN"
    code: str
    item_id: str
    index: int
    message: str


@dataclasses.dataclass
class AuditReport:
    source: str
    byte_size: int
    sha256: str
    item_count: int
    findings: List[Finding]

    @property
    def error_count(self) -> int:
        return sum(1 for f in self.findings if f.severity == "ERROR")

    @property
    def warn_count(self) -> int:
        return sum(1 for f in self.findings if f.severity == "WARN")

    @property
    def ok(self) -> bool:
        return self.error_count == 0


def count_hook_words(text: str) -> List[str]:
    """Extract spoken/written words, ignoring standalone punctuation like em-dashes."""
    return WORD_RE.findall(text)


def _strings_in(value: Any, path: str = "") -> List[Tuple[str, str]]:
    """Every string inside a JSON value, with a readable path."""
    found: List[Tuple[str, str]] = []
    if isinstance(value, str):
        found.append((path, value))
    elif isinstance(value, list):
        for i, v in enumerate(value):
            found.extend(_strings_in(v, f"{path}[{i}]"))
    elif isinstance(value, dict):
        for k, v in value.items():
            found.extend(_strings_in(v, f"{path}.{k}" if path else str(k)))
    return found


def banned_terms_in(text: str) -> List[str]:
    hits = [m.group(0) for m in BANNED_RE.finditer(text)]
    if _EXTRA_RE is not None:
        hits += [m.group(0) for m in _EXTRA_RE.finditer(text)]
    hits += [m.group(0) for m in BANNED_GLUED_RE.finditer(text)]
    return hits


def _extract_items_and_filters(
    payload: Any,
) -> Tuple[Optional[List[Any]], Optional[Set[str]], Optional[str]]:
    """Support either a top-level list or an object with items/games + optional filters."""
    if isinstance(payload, list):
        return payload, None, None

    if isinstance(payload, dict):
        discovered_tags: Optional[Set[str]] = None
        if "filters" in payload:
            raw_filters = payload["filters"]
            if not isinstance(raw_filters, list):
                return None, None, "Top-level 'filters' must be a JSON array."
            tags: Set[str] = set()
            for idx, entry in enumerate(raw_filters):
                if isinstance(entry, dict) and isinstance(entry.get("id"), str):
                    fid = entry["id"].strip()
                    if fid and fid != "all":
                        tags.add(fid)
                elif isinstance(entry, str) and entry.strip():
                    fid = entry.strip()
                    if fid != "all":
                        tags.add(fid)
                else:
                    return (
                        None,
                        None,
                        f"Invalid filter entry at filters[{idx}]; expected string or object with 'id'.",
                    )
            discovered_tags = tags

        for key in ("items", "games", "catalogue"):
            if key in payload:
                if not isinstance(payload[key], list):
                    return None, None, f"Top-level '{key}' must be a JSON array."
                return payload[key], discovered_tags, None

        return (
            None,
            None,
            "Top-level JSON object must contain an 'items', 'games', or 'catalogue' array.",
        )

    return None, None, "Top-level JSON root must be an array or an object."


def _validate_url(
    url_val: Any,
    repo_root: Optional[Path],
) -> List[Tuple[str, str, str]]:
    """Return list of (severity, code, message) for a game's url field."""
    issues: List[Tuple[str, str, str]] = []
    if not isinstance(url_val, str) or not url_val.strip():
        issues.append(("ERROR", "URL_EMPTY", "Field 'url' must be a non-empty string."))
        return issues

    if url_val != url_val.strip() or any(ch.isspace() for ch in url_val):
        issues.append(
            ("ERROR", "URL_WHITESPACE", f"Field 'url' contains whitespace: {url_val!r}.")
        )
        return issues

    parsed = urllib.parse.urlsplit(url_val)
    scheme = parsed.scheme.lower()

    if scheme in ("javascript", "data", "vbscript", "file"):
        issues.append(
            ("ERROR", "URL_FORBIDDEN_SCHEME", f"Disallowed URL scheme '{scheme}:' in {url_val!r}.")
        )
        return issues

    if scheme == "http":
        issues.append(
            ("ERROR", "URL_INSECURE_HTTP", f"Insecure 'http://' URL not allowed: {url_val!r}.")
        )
        return issues

    if scheme == "https":
        if not parsed.netloc:
            issues.append(
                ("ERROR", "URL_MISSING_HOST", f"HTTPS URL is missing a hostname: {url_val!r}.")
            )
        # Optional local repo check when pointing at madebymatt-play.uk paths
        if repo_root is not None and parsed.netloc in (
            "madebymatt-play.uk",
            "www.madebymatt-play.uk",
        ):
            rel_path = parsed.path.lstrip("/")
            if rel_path:
                issues.extend(_check_repo_path(repo_root, rel_path, url_val))
        return issues

    if scheme != "":
        issues.append(
            ("ERROR", "URL_UNKNOWN_SCHEME", f"Unsupported URL scheme '{scheme}:' in {url_val!r}.")
        )
        return issues

    # Relative or site-root path
    if not parsed.path:
        issues.append(
            ("ERROR", "URL_PATH_EMPTY", f"Relative URL must include a path: {url_val!r}.")
        )
        return issues

    if "\\" in parsed.path:
        issues.append(
            ("ERROR", "URL_BACKSLASH", f"URL path must use forward slashes '/': {url_val!r}.")
        )

    if repo_root is not None:
        rel_path = parsed.path.lstrip("/")
        if rel_path:
            issues.extend(_check_repo_path(repo_root, rel_path, url_val))

    return issues


def _check_repo_path(
    repo_root: Path, rel_path: str, raw_url: str
) -> List[Tuple[str, str, str]]:
    issues: List[Tuple[str, str, str]] = []
    candidate = (repo_root / rel_path).resolve()
    root_resolved = repo_root.resolve()
    try:
        candidate.relative_to(root_resolved)
    except ValueError:
        issues.append(
            ("ERROR", "URL_PATH_TRAVERSAL", f"URL escapes repo root: {raw_url!r}.")
        )
        return issues

    if candidate.is_dir():
        index_html = candidate / "index.html"
        if not index_html.is_file():
            issues.append(
                (
                    "ERROR",
                    "URL_MISSING_INDEX",
                    f"Directory target missing index.html on disk: {rel_path}/index.html",
                )
            )
    elif not candidate.is_file():
        issues.append(
            ("ERROR", "URL_MISSING_FILE", f"Target path not found under repo root: {rel_path}")
        )
    return issues


def lint_catalogue_bytes(
    raw_bytes: bytes,
    source_label: str = "<memory>",
    allowed_tags: Optional[Sequence[str]] = None,
    repo_root: Optional[Path] = None,
) -> AuditReport:
    """Validate raw UTF-8 JSON bytes and return a structured AuditReport."""
    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    byte_size = len(raw_bytes)
    findings: List[Finding] = []

    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        findings.append(
            Finding("ERROR", "UTF8_DECODE", "<root>", -1, f"Invalid UTF-8 encoding: {exc}")
        )
        return AuditReport(source_label, byte_size, sha256, 0, findings)

    if text.startswith("\ufeff"):
        findings.append(
            Finding("WARN", "UTF8_BOM", "<root>", -1, "File starts with a UTF-8 BOM; prefer plain UTF-8.")
        )
        text = text.lstrip("\ufeff")

    try:
        payload = json.loads(text)
    except json.JSONDecodeError as exc:
        findings.append(
            Finding(
                "ERROR",
                "JSON_SYNTAX",
                "<root>",
                -1,
                f"Invalid JSON at line {exc.lineno}, column {exc.colno}: {exc.msg}",
            )
        )
        return AuditReport(source_label, byte_size, sha256, 0, findings)

    items, discovered_tags, shape_err = _extract_items_and_filters(payload)
    if shape_err is not None or items is None:
        findings.append(Finding("ERROR", "ROOT_SHAPE", "<root>", -1, shape_err or "Invalid root."))
        return AuditReport(source_label, byte_size, sha256, 0, findings)

    if len(items) == 0:
        findings.append(
            Finding("ERROR", "CATALOGUE_EMPTY", "<root>", -1, "Catalogue contains 0 game entries.")
        )
        return AuditReport(source_label, byte_size, sha256, 0, findings)

    if allowed_tags is not None:
        valid_tag_set: Set[str] = {t.strip() for t in allowed_tags if t.strip()}
    elif discovered_tags is not None and len(discovered_tags) > 0:
        valid_tag_set = discovered_tags
    else:
        valid_tag_set = set(DEFAULT_ALLOWED_TAGS)

    seen_ids: Dict[str, int] = {}
    seen_titles: Dict[str, int] = {}

    for idx, entry in enumerate(items):
        fallback_label = f"item[{idx}]"
        if not isinstance(entry, dict):
            findings.append(
                Finding("ERROR", "ITEM_NOT_OBJECT", fallback_label, idx, "Entry must be a JSON object.")
            )
            continue

        # 1. ID check
        raw_id = entry.get("id")
        if not isinstance(raw_id, str) or not raw_id.strip():
            item_id = fallback_label
            findings.append(
                Finding("ERROR", "ID_MISSING", item_id, idx, "Field 'id' must be a non-empty string.")
            )
        else:
            item_id = raw_id.strip()
            if raw_id != item_id or not ID_RE.match(item_id):
                findings.append(
                    Finding(
                        "ERROR",
                        "ID_FORMAT",
                        item_id,
                        idx,
                        f"Field 'id' must be lowercase kebab-case ([a-z0-9-]): {raw_id!r}.",
                    )
                )
            if item_id in seen_ids:
                findings.append(
                    Finding(
                        "ERROR",
                        "ID_DUPLICATE",
                        item_id,
                        idx,
                        f"Duplicate 'id' {item_id!r} (first seen at index {seen_ids[item_id]}).",
                    )
                )
            else:
                seen_ids[item_id] = idx

        # 2. Title check
        title = entry.get("title")
        if not isinstance(title, str) or not title.strip():
            findings.append(
                Finding("ERROR", "TITLE_MISSING", item_id, idx, "Field 'title' must be a non-empty string.")
            )
        else:
            norm_title = title.strip().lower()
            if norm_title in seen_titles:
                findings.append(
                    Finding(
                        "WARN",
                        "TITLE_DUPLICATE",
                        item_id,
                        idx,
                        f"Duplicate title {title.strip()!r} (first seen at index {seen_titles[norm_title]}).",
                    )
                )
            else:
                seen_titles[norm_title] = idx

        # 3. Hook check (strictly 5–7 words)
        hook = entry.get("hook")
        if not isinstance(hook, str) or not hook.strip():
            findings.append(
                Finding("ERROR", "HOOK_MISSING", item_id, idx, "Field 'hook' must be a non-empty string.")
            )
        else:
            if HTML_TAG_RE.search(hook):
                findings.append(
                    Finding("ERROR", "HOOK_HTML", item_id, idx, "Field 'hook' must be plain text (no HTML tags).")
                )
            words = count_hook_words(hook)
            wc = len(words)
            if wc < HOOK_MIN_WORDS or wc > HOOK_MAX_WORDS:
                findings.append(
                    Finding(
                        "ERROR",
                        "HOOK_WORD_COUNT",
                        item_id,
                        idx,
                        f"Field 'hook' has {wc} words (expected {HOOK_MIN_WORDS}–{HOOK_MAX_WORDS}): {hook!r}",
                    )
                )

        # 4. URL check
        for sev, code, msg in _validate_url(entry.get("url"), repo_root):
            findings.append(Finding(sev, code, item_id, idx, msg))

        # 5. First 30 seconds check (strictly 3 non-empty steps)
        first30 = entry.get("first30")
        if not isinstance(first30, list):
            findings.append(
                Finding(
                    "ERROR",
                    "FIRST30_TYPE",
                    item_id,
                    idx,
                    "Field 'first30' must be a JSON array of 3 step strings.",
                )
            )
        else:
            if len(first30) != FIRST30_REQUIRED_STEPS:
                findings.append(
                    Finding(
                        "ERROR",
                        "FIRST30_COUNT",
                        item_id,
                        idx,
                        f"Field 'first30' has {len(first30)} steps (expected {FIRST30_REQUIRED_STEPS}).",
                    )
                )
            for s_idx, step in enumerate(first30):
                if not isinstance(step, str) or not step.strip():
                    findings.append(
                        Finding(
                            "ERROR",
                            "FIRST30_STEP_EMPTY",
                            item_id,
                            idx,
                            f"first30[{s_idx}] must be a non-empty string.",
                        )
                    )
                else:
                    clean_step = step.strip()
                    if HTML_TAG_RE.search(clean_step) or "<" in clean_step or ">" in clean_step:
                        findings.append(
                            Finding(
                                "ERROR",
                                "FIRST30_HTML_CHARS",
                                item_id,
                                idx,
                                f"first30[{s_idx}] contains '<' or '>' (use plain text, not arrows/HTML).",
                            )
                        )
                    if len(clean_step) > FIRST30_WARN_LEN:
                        findings.append(
                            Finding(
                                "WARN",
                                "FIRST30_STEP_LONG",
                                item_id,
                                idx,
                                f"first30[{s_idx}] is {len(clean_step)} chars (keep <= {FIRST30_WARN_LEN} for mobile scan).",
                            )
                        )

        # 6. Tags validation & boolean flag consistency
        tags = entry.get("tags")
        tag_set_on_item: Set[str] = set()
        if not isinstance(tags, list) or len(tags) == 0:
            findings.append(
                Finding(
                    "ERROR",
                    "TAGS_EMPTY",
                    item_id,
                    idx,
                    "Field 'tags' must be a non-empty array of valid tag strings.",
                )
            )
        else:
            for t_idx, tag in enumerate(tags):
                if not isinstance(tag, str) or not tag.strip():
                    findings.append(
                        Finding(
                            "ERROR",
                            "TAG_INVALID_TYPE",
                            item_id,
                            idx,
                            f"tags[{t_idx}] must be a non-empty string.",
                        )
                    )
                    continue
                t_clean = tag.strip()
                if tag != t_clean:
                    findings.append(
                        Finding(
                            "ERROR",
                            "TAG_WHITESPACE",
                            item_id,
                            idx,
                            f"tags[{t_idx}] has leading/trailing whitespace: {tag!r}.",
                        )
                    )
                if t_clean in tag_set_on_item:
                    findings.append(
                        Finding(
                            "ERROR",
                            "TAG_DUPLICATE",
                            item_id,
                            idx,
                            f"Duplicate tag {t_clean!r} in 'tags'.",
                        )
                    )
                tag_set_on_item.add(t_clean)
                if t_clean not in valid_tag_set:
                    allowed_sorted = ", ".join(sorted(valid_tag_set))
                    findings.append(
                        Finding(
                            "ERROR",
                            "TAG_UNKNOWN",
                            item_id,
                            idx,
                            f"Unknown tag {t_clean!r} (allowed: {allowed_sorted}).",
                        )
                    )

        # Optional boolean cross-checks
        if entry.get("passport") is True and "passport" in valid_tag_set and "passport" not in tag_set_on_item:
            findings.append(
                Finding(
                    "WARN",
                    "PASSPORT_TAG_MISMATCH",
                    item_id,
                    idx,
                    "Entry has 'passport': true but omits 'passport' from 'tags' (won't show under Passport chip).",
                )
            )
        if entry.get("calm") is True and "calm" in valid_tag_set and "calm" not in tag_set_on_item:
            findings.append(
                Finding(
                    "WARN",
                    "CALM_TAG_MISMATCH",
                    item_id,
                    idx,
                    "Entry has 'calm': true but omits 'calm' from 'tags' (won't show under Calm chip).",
                )
            )

        # 7. No placeholder left in any field (TODO, TBD, FIXME, XXX)
        for where, text in _strings_in(entry):
            if TODO_RE.search(text):
                findings.append(
                    Finding("ERROR", "TODO_FIELD", item_id, idx, f"Field '{where}' still holds a placeholder: {text!r}.")
                )

        # 8. Names rule and plain words over the pupil-facing copy
        copy_fields: List[Tuple[str, str]] = []
        for key in ("hook", "blurb", "time"):
            if isinstance(entry.get(key), str):
                copy_fields.append((key, entry[key]))
        for key in ("first30", "meta"):
            if isinstance(entry.get(key), list):
                copy_fields.extend((f"{key}[{i}]", v) for i, v in enumerate(entry[key]) if isinstance(v, str))
        for where, text in copy_fields:
            hits = banned_terms_in(text)
            if hits:
                findings.append(
                    Finding("ERROR", "BANNED_TERM", item_id, idx, f"Field '{where}' uses {', '.join(sorted(set(hits)))} (names rule / plain words): {text!r}.")
                )

        # 9. Optional time badge: a plain range, never a mode name
        if "time" in entry:
            if not isinstance(entry["time"], str) or not TIME_RE.match(entry["time"]):
                findings.append(
                    Finding("ERROR", "TIME_FORMAT", item_id, idx, f"Field 'time' must read like '2–5 min', '15+ min', 'No time limit' or 'Whole-class session': {entry.get('time')!r}.")
                )

        # 10. Optional blurb: one or two plain sentences
        if "blurb" in entry:
            blurb = entry["blurb"]
            if not isinstance(blurb, str) or not blurb.strip() or blurb != blurb.strip():
                findings.append(Finding("ERROR", "BLURB_INVALID", item_id, idx, "Field 'blurb' must be a non-empty trimmed string."))
            else:
                if "<" in blurb or ">" in blurb:
                    findings.append(Finding("ERROR", "BLURB_HTML", item_id, idx, "Field 'blurb' must be plain text (no '<' or '>')."))
                if len(blurb) > BLURB_MAX_LEN:
                    findings.append(Finding("ERROR", "BLURB_LONG", item_id, idx, f"Field 'blurb' is {len(blurb)} chars (max {BLURB_MAX_LEN})."))
                if not blurb.endswith("."):
                    findings.append(Finding("ERROR", "BLURB_END", item_id, idx, "Field 'blurb' must end with a full stop."))

        # Optional meta array check if supplied
        if "meta" in entry:
            meta = entry["meta"]
            if not isinstance(meta, list) or any(
                not isinstance(m, str) or not m.strip() for m in meta
            ):
                findings.append(
                    Finding(
                        "ERROR",
                        "META_INVALID",
                        item_id,
                        idx,
                        "Optional field 'meta' must be an array of non-empty strings.",
                    )
                )

    return AuditReport(
        source=source_label,
        byte_size=byte_size,
        sha256=sha256,
        item_count=len(items),
        findings=findings,
    )


def lint_catalogue_file(
    path: Path,
    allowed_tags: Optional[Sequence[str]] = None,
    repo_root: Optional[Path] = None,
) -> AuditReport:
    """Read file strictly as bytes (read-only) and verify byte-for-byte non-mutation."""
    if not path.is_file():
        return AuditReport(
            source=str(path),
            byte_size=0,
            sha256="",
            item_count=0,
            findings=[
                Finding("ERROR", "FILE_NOT_FOUND", "<root>", -1, f"Input file not found: {path}")
            ],
        )

    raw_before = path.read_bytes()
    report = lint_catalogue_bytes(
        raw_bytes=raw_before,
        source_label=str(path),
        allowed_tags=allowed_tags,
        repo_root=repo_root,
    )
    return report


def format_human_report(report: AuditReport, counts_only: bool = False) -> str:
    status = "PASS" if report.ok else "FAIL"
    lines = [
        f"[{status}] {report.source}",
        f"  bytes={report.byte_size}  sha256={report.sha256[:16]}...  "
        f"items={report.item_count}  errors={report.error_count}  warnings={report.warn_count}",
    ]
    if not counts_only and report.findings:
        for f in report.findings:
            loc = f"{f.item_id}" if f.index < 0 else f"#{f.index} ({f.item_id})"
            lines.append(f"  - [{f.severity}] {f.code} @ {loc}: {f.message}")
    return "\n".join(lines)


def report_to_dict(report: AuditReport) -> Dict[str, Any]:
    return {
        "ok": report.ok,
        "source": report.source,
        "byte_size": report.byte_size,
        "sha256": report.sha256,
        "item_count": report.item_count,
        "error_count": report.error_count,
        "warn_count": report.warn_count,
        "findings": [dataclasses.asdict(f) for f in report.findings],
    }


# ============================================================================
# BUILT-IN SELFTEST SUITE (--selftest)
# ============================================================================
def _make_valid_item(**overrides: Any) -> Dict[str, Any]:
    base: Dict[str, Any] = {
        "id": "apexpool-v6",
        "title": "Apex Pool V6",
        "url": "https://www.madebymatt-play.uk/apexpool/",
        "hook": "Call your cue-ball leave, then pot.",  # 6 words (cue-ball = 1)
        "genre": "Sport",
        "passport": True,
        "calm": False,
        "tags": ["fast", "thinky", "passport"],
        "meta": ["2–5 min", "Touch / Keys"],
        "first30": [
            "Tap the felt to call where the white ball will finish.",
            "Drag back to aim and add draw, stun, or side spin.",
            "Release to shoot and score your Leave Rating out of 100.",
        ],
    }
    base.update(overrides)
    return base


def run_selftests(verbose: bool = False) -> int:
    tests_run = 0
    failures: List[str] = []

    def check(name: str, cond: bool, detail: str = "") -> None:
        nonlocal tests_run
        tests_run += 1
        if not cond:
            failures.append(f"FAIL: {name}" + (f" — {detail}" if detail else ""))
        elif verbose:
            print(f"  ok: {name}")

    # 1. Valid array passes with 0 errors, 0 warnings
    valid_bytes = json.dumps([_make_valid_item()]).encode("utf-8")
    r_valid = lint_catalogue_bytes(valid_bytes, "valid.json")
    check("valid_catalogue_passes", r_valid.ok and r_valid.warn_count == 0, str(r_valid.findings))

    # 2. Hook word-count boundaries (4 fails, 5 passes, 7 passes, 8 fails, em-dash ignored)
    r_4w = lint_catalogue_bytes(
        json.dumps([_make_valid_item(hook="Pot all the balls.")]).encode("utf-8")
    )
    check("hook_4_words_rejected", any(f.code == "HOOK_WORD_COUNT" for f in r_4w.findings))

    r_5w = lint_catalogue_bytes(
        json.dumps([_make_valid_item(hook="Plant glowing seeds — breed flora.")]).encode("utf-8")
    )
    check("hook_5_words_with_emdash_passes", r_5w.ok, str(r_5w.findings))

    r_7w = lint_catalogue_bytes(
        json.dumps([_make_valid_item(hook="Slingshot probes around gravity with one boost.")]).encode("utf-8")
    )
    check("hook_7_words_passes", r_7w.ok, str(r_7w.findings))

    r_8w = lint_catalogue_bytes(
        json.dumps(
            [_make_valid_item(hook="Slingshot tiny probes around heavy gravity with boost.")]
        ).encode("utf-8")
    )
    check("hook_8_words_rejected", any(f.code == "HOOK_WORD_COUNT" for f in r_8w.findings))

    # 3. first30 step count & angle-bracket safety
    r_2steps = lint_catalogue_bytes(
        json.dumps([_make_valid_item(first30=["Step one.", "Step two."])]).encode("utf-8")
    )
    check("first30_2_steps_rejected", any(f.code == "FIRST30_COUNT" for f in r_2steps.findings))

    r_arrow = lint_catalogue_bytes(
        json.dumps(
            [_make_valid_item(first30=["Drag -> aim", "Set spin", "Release shot"])]
        ).encode("utf-8")
    )
    check("first30_angle_bracket_rejected", any(f.code == "FIRST30_HTML_CHARS" for f in r_arrow.findings))

    # 4. URL checks (empty, http://, javascript:, whitespace, relative valid)
    for bad_url, expected_code in (
        ("", "URL_EMPTY"),
        ("   ", "URL_EMPTY"),
        ("http://www.madebymatt-play.uk/apexpool/", "URL_INSECURE_HTTP"),
        ("javascript:alert(1)", "URL_FORBIDDEN_SCHEME"),
        ("https://www.madebymatt-play.uk/apex pool/", "URL_WHITESPACE"),
    ):
        rep = lint_catalogue_bytes(json.dumps([_make_valid_item(url=bad_url)]).encode("utf-8"))
        check(
            f"url_rejects_{expected_code.lower()}",
            any(f.code == expected_code for f in rep.findings),
            str(rep.findings),
        )

    r_rel = lint_catalogue_bytes(
        json.dumps([_make_valid_item(url="/Lessons/Games/Neon_Garden.html")]).encode("utf-8")
    )
    check("url_site_root_relative_passes", r_rel.ok, str(r_rel.findings))

    # 5. Tag validation (unknown tag, duplicate tag, empty tags, wrapper filters discovery)
    r_bad_tag = lint_catalogue_bytes(
        json.dumps([_make_valid_item(tags=["fast", "arcade"])]).encode("utf-8")
    )
    check("unknown_tag_rejected", any(f.code == "TAG_UNKNOWN" for f in r_bad_tag.findings))

    r_dup_tag = lint_catalogue_bytes(
        json.dumps([_make_valid_item(tags=["fast", "fast", "passport"])]).encode("utf-8")
    )
    check("duplicate_tag_rejected", any(f.code == "TAG_DUPLICATE" for f in r_dup_tag.findings))

    wrapped_payload = {
        "filters": [{"id": "all"}, {"id": "customtag"}, {"id": "passport"}],
        "items": [_make_valid_item(tags=["customtag", "passport"])],
    }
    r_wrapped = lint_catalogue_bytes(json.dumps(wrapped_payload).encode("utf-8"))
    check("wrapper_filters_auto_discovered", r_wrapped.ok, str(r_wrapped.findings))

    # 6. Duplicate ID detection & Passport warning check
    two_items = [
        _make_valid_item(id="same-id", title="One"),
        _make_valid_item(id="same-id", title="Two"),
    ]
    r_dup_id = lint_catalogue_bytes(json.dumps(two_items).encode("utf-8"))
    check("duplicate_id_rejected", any(f.code == "ID_DUPLICATE" for f in r_dup_id.findings))

    r_warn_pp = lint_catalogue_bytes(
        json.dumps([_make_valid_item(passport=True, tags=["fast"])]).encode("utf-8")
    )
    check(
        "passport_flag_without_tag_warns",
        r_warn_pp.ok and any(f.code == "PASSPORT_TAG_MISMATCH" for f in r_warn_pp.findings),
        str(r_warn_pp.findings),
    )

    # 7. Read-only file integrity + --repo-root disk check in temporary directory
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_root = Path(tmpdir)
        (tmp_root / "apexpool").mkdir()
        (tmp_root / "apexpool" / "index.html").write_text("<!doctype html>", encoding="utf-8")

        cat_file = tmp_root / "catalogue.json"
        payload_bytes = json.dumps([_make_valid_item(url="/apexpool/")]).encode("utf-8")
        cat_file.write_bytes(payload_bytes)
        mtime_before = os.stat(cat_file).st_mtime_ns
        sha_before = hashlib.sha256(cat_file.read_bytes()).hexdigest()

        r_disk_ok = lint_catalogue_file(cat_file, repo_root=tmp_root)
        mtime_after = os.stat(cat_file).st_mtime_ns
        sha_after = hashlib.sha256(cat_file.read_bytes()).hexdigest()

        check("repo_root_existing_index_passes", r_disk_ok.ok, str(r_disk_ok.findings))
        check(
            "file_strictly_unmodified",
            sha_before == sha_after and mtime_before == mtime_after,
        )

        r_disk_missing = lint_catalogue_bytes(
            json.dumps([_make_valid_item(url="/missing-game/")]).encode("utf-8"),
            repo_root=tmp_root,
        )
        check(
            "repo_root_missing_path_rejected",
            any(f.code == "URL_MISSING_FILE" for f in r_disk_missing.findings),
            str(r_disk_missing.findings),
        )

    # Names rule, placeholders, time badge and blurb (added for the Play shelf)
    def codes_for(**overrides: Any) -> Set[str]:
        rep = lint_catalogue_bytes(json.dumps([_make_valid_item(**overrides)]).encode("utf-8"))
        return {f.code for f in rep.findings if f.severity == "ERROR"}

    set_extra_terms(["Zorbophone", "Quillnet"])  # made-up stand-ins for the untracked names list
    check("extra_term_in_blurb", "BANNED_TERM" in codes_for(blurb="Great on a Zorbophone."))
    check("extra_term_case_insensitive", "BANNED_TERM" in codes_for(hook="Play it on your quillnet today."))
    set_extra_terms([])
    check("extra_terms_cleared", "BANNED_TERM" not in codes_for(blurb="Great on a Zorbophone."))
    check("banned_jargon_in_first30", "BANNED_TERM" in codes_for(first30=["Move with WASD.", "Aim.", "Shoot."]))
    check("banned_glued_hz", "BANNED_TERM" in codes_for(blurb="Smooth 120Hz physics."))
    check("banned_version_badge_in_meta", "BANNED_TERM" in codes_for(meta=["Passport V4"]))
    check("banned_jargon_case_insensitive", "BANNED_TERM" in codes_for(blurb="Duel over lan tonight."))
    check("banned_not_substring", "BANNED_TERM" not in codes_for(blurb="Plan a landing and macro moves."))
    check("todo_rejected_anywhere", "TODO_FIELD" in codes_for(genre="TODO pick one"))
    check("tbd_rejected_in_first30", "TODO_FIELD" in codes_for(first30=["Step one.", "TBD", "Step three."]))
    check("time_range_ok", "TIME_FORMAT" not in codes_for(time="2–10 min"))
    check("time_mode_name_rejected", "TIME_FORMAT" in codes_for(time="Tour / Quick"))
    check("blurb_html_rejected", "BLURB_HTML" in codes_for(blurb="<b>Bold</b> claims."))
    check("blurb_needs_full_stop", "BLURB_END" in codes_for(blurb="No full stop"))
    check("plain_valid_item_still_clean", codes_for(time="3–5 min", blurb="A short, plain blurb.") == set())

    if failures:
        for line in failures:
            print(line, file=sys.stderr)
        print(f"SELFTEST FAILED ({len(failures)}/{tests_run} failed)", file=sys.stderr)
        return 1

    print(f"SELFTEST PASS ({tests_run}/{tests_run} checks ok)")
    return 0


# ============================================================================
# CLI ENTRYPOINT
# ============================================================================
def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="play_catalogue_lint.py",
        description="Read-only validator for madebymatt-play.uk game catalogue JSON files.",
    )
    p.add_argument(
        "files",
        nargs="*",
        help="Path(s) to game catalogue JSON file(s) to validate.",
    )
    p.add_argument(
        "--allowed-tags",
        default=None,
        help=(
            "Comma-separated allowed tags override "
            f"(default: {','.join(DEFAULT_ALLOWED_TAGS)}, or auto-read from top-level 'filters')."
        ),
    )
    p.add_argument(
        "--repo-root",
        type=Path,
        default=None,
        help="Optional local repository root to verify relative / site-root URL targets exist.",
    )
    p.add_argument(
        "--strict-warnings",
        action="store_true",
        help="Treat warnings (e.g. passport/tag mismatch, >110 char steps) as non-zero exit.",
    )
    p.add_argument(
        "--counts-only",
        action="store_true",
        help="Print one-line summary counts per file without individual finding lines.",
    )
    p.add_argument(
        "--json",
        action="store_true",
        dest="json_out",
        help="Emit machine-readable JSON report to stdout.",
    )
    p.add_argument(
        "--terms-file",
        type=Path,
        default=None,
        help="Untracked file of names-rule terms (one per line) to refuse in copy; also read from PLAY_NAMES_TERMS_FILE.",
    )
    p.add_argument(
        "--selftest",
        action="store_true",
        help="Run built-in unit tests and exit.",
    )
    p.add_argument(
        "--verbose",
        action="store_true",
        help="Show individual passing checks during --selftest.",
    )
    return p


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.selftest:
        return run_selftests(verbose=args.verbose)

    terms_path = args.terms_file or (Path(os.environ["PLAY_NAMES_TERMS_FILE"]) if os.environ.get("PLAY_NAMES_TERMS_FILE") else None)
    if terms_path is not None:
        set_extra_terms(load_terms_file(terms_path))

    if not args.files:
        parser.error("Provide at least one JSON file path, or pass --selftest.")

    allowed_tags: Optional[List[str]] = None
    if args.allowed_tags is not None:
        allowed_tags = [t.strip() for t in args.allowed_tags.split(",") if t.strip()]

    reports: List[AuditReport] = []
    for raw_path in args.files:
        rep = lint_catalogue_file(
            Path(raw_path),
            allowed_tags=allowed_tags,
            repo_root=args.repo_root,
        )
        reports.append(rep)

    if args.json_out:
        print(json.dumps([report_to_dict(r) for r in reports], indent=2))
    else:
        for rep in reports:
            print(format_human_report(rep, counts_only=args.counts_only))

    any_failed = any(
        (not r.ok) or (args.strict_warnings and r.warn_count > 0) for r in reports
    )
    return 1 if any_failed else 0


if __name__ == "__main__":
    sys.exit(main())
