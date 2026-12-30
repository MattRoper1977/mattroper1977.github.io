# HC3 served pinch-zoom recovery — 2026-09-07

Rollback before implementation: Site38630cbf05c6272631e4c69828144afca174d4e0.
No app or game source changes. The old pinch instrument was not recovered from
Claude's retained branches/artifacts. Reconstruct only the read-only verifier.

Derive affected files from merged Apps#37–40, Site#278 and Lessons#350, then
reconcile every route with the canonical Apps manifest or69-route game census.
Recover the successful exact-source Apps and Games publication artifacts, bind
each to its upload/deploy attempt, and compare fetched HTML with those bytes.
Measure actual Chromium touch pinch on the published app/game interface at390px,
plus desktop load/usable navigation. Use a real unblocked control, one planted
viewport/touch block that must prevent zoom, then restore; report missing or
failed targets by route. No source injection into the live pages. Preserve console,
network and screenshots as findings; arbitrary pre-existing findings are not green.

The workflow checks the candidate instrument against the active publications. Its
record distinguishes instrument SHA, source main SHA, publication SHA and live
bytes. Missing/expired publication evidence is INCONCLUSIVE, never replaced with
a new local build. No Science publisher, owned route or game source is edited.

## Current publication check, 30 December 2026

The measurements at ea0876b2 remain invalid. HC4 already checks declarations
and recorded local measurements. This check adds a comparison against the two
deployed archives and keyboard navigation on the live routes. Compare the full
set with HC4's independent inventory as well as the original PRs and census.

At 390 × 844, use two actual touch contacts. The centre probes expand from
130 to 346 CSS pixels, with animation frames between moves. Keep the smaller
corner probe within the viewport. Never set page scale. The unblocked and
restored controls must each exceed 1.5 times the starting scale. The planted
block must keep all four probes at scale 1 within 1%. Check focus at both
1280 × 844 and 1366 × 768.

The automated result describes Chromium mobile emulation. It cannot establish
physical phone behaviour. Keep the manual check in docs/HC4_PINCH_PHONECHECK.md
separate. A successful local replay does not replace the live workflow.
