#!/usr/bin/env bash
# Negative control for tools/verify_olympics_live.mjs.
#
# §0.4 binding: a gate's green does not count until the gate has been proven
# able to go red. This knocks over every limb in turn, from a known-good
# baseline, and requires each one to exit non-zero and to name itself.
#
# The arcade limb gets the sharpest control of the set. A shelf of 46 is
# served and all 46 cards ARE appended to #allGrid — but CSS collapses them.
# A node-counting assertion passes that fixture. The one in this repo must
# fail it, which is the whole difference between counting nodes and measuring
# what a person is actually shown.
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SITE="$(cd "$HERE/.." && pwd)"
GAMES_JSON="${1:?usage: verify_olympics_live_selftest.sh <path to games.json>}"
WORK="$(mktemp -d)"
fails=0
PIDS=()

# Servers are started directly, never behind `( … ) &`. A subshell hands back
# the subshell's PID, the kill lands there, and python keeps the port — which
# is exactly how a stale server from an earlier run served a since-deleted
# fixture to this harness and reported a false red.
#
# J92: every call site is `URL="$(serve …)"`, and a command substitution IS a
# subshell — so `PIDS+=($!)` filled an array the parent never saw, the EXIT
# trap killed nothing, and one run left 7 fixture servers alive on 127.0.0.1,
# each serving a directory the trap had already deleted (measured, red-first).
# The PID is therefore also written to a file under $WORK, which the trap
# reads: a file crosses the subshell boundary, an array does not.
serve() {  # serve <dir> -> echoes the URL it is actually listening on
  local dir="$1" port
  port="$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()')"
  python3 -m http.server "$port" --bind 127.0.0.1 --directory "$dir" >/dev/null 2>&1 &
  PIDS+=($!)
  echo "$!" >> "$WORK/server.pids"
  for _ in $(seq 1 40); do
    curl -sf -o /dev/null "http://127.0.0.1:$port/" && break
    sleep 0.25
  done
  echo "http://127.0.0.1:$port"
}

cleanup() {
  for p in "${PIDS[@]:-}" $(cat "$WORK/server.pids" 2>/dev/null); do [ -n "$p" ] && kill "$p" 2>/dev/null; done
  rm -rf "$WORK"
}
trap cleanup EXIT

# ---- baseline fixture -------------------------------------------------------
mkdir -p "$WORK/root/Games" "$WORK/served" "$WORK/run" "$WORK/data"
cp -r "$SITE/games" "$WORK/root/"
cp "$GAMES_JSON" "$WORK/root/Games/games.json"
cp "$GAMES_JSON" "$WORK/served/games.json"
cp "$SITE/worldstage/index.html" "$WORK/served/worldstage.html"
cp "$HERE/verify_olympics_live.mjs" "$WORK/run/"
mkdir -p "$WORK/run/lib" "$WORK/domain-split/play"
cp "$HERE/lib/play-edition-links.mjs" "$WORK/run/lib/"
cp "$SITE/domain-split/play/additions.json" "$WORK/domain-split/play/"


# THE VERIFIER'S DECLARED INPUTS TRAVEL WITH IT.
# #127 stopped the verifier restating the NEW· holder and had it read that
# declared fact from data/new-release-occupants.json, resolved beside itself as
# `new URL('../data/…', import.meta.url)`. This harness copies the verifier
# ALONE into $WORK/run, so the record resolved to $WORK/data — which did not
# exist. The record was unreadable, holder-record-readable went red exactly as
# designed, marker-matches-record cascaded on a null declared holder, and the
# baseline check killed the self-test before a single control ran.
#
# The cure is the harness carrying what the verifier READS, never the verifier
# loosening how it resolves it: a verifier that shrugged at a missing record
# would pass on a record nobody could read, which is the failure this limb
# exists to make loud. Control 9 below proves that loudness survived the fix.
cp "$SITE/data/new-release-occupants.json" "$WORK/data/"

# The script is copied to a scratch dir, so playwright has to be findable from
# there. Resolve where it ACTUALLY lives rather than guessing a path: CI
# installs it into the repo, this container carries it globally, and a
# hard-coded path would work in exactly one of those and fail silently in the
# other. ESM ignores NODE_PATH, hence the symlink rather than an env var.
PW_ENTRY="$(NODE_PATH="${NODE_PATH:-/opt/node22/lib/node_modules}" \
  node -e 'try{console.log(require.resolve("playwright"))}catch(e){}' 2>/dev/null)"
if [ -z "$PW_ENTRY" ]; then
  echo "  BROKEN cannot resolve playwright — the arcade limbs cannot be controlled"
  exit 1
fi
PW_ROOT="${PW_ENTRY%%/node_modules/*}/node_modules"
ln -sfn "$PW_ROOT" "$WORK/run/node_modules"
echo "  playwright resolved at $PW_ROOT"

BASE_URL="$(serve "$WORK/root")/games/"

run() {  # run <served-games> <served-olympics> <arcade-url>
  ( cd "$WORK/run" && node verify_olympics_live.mjs \
      --served-games "$1" --repo-games "$GAMES_JSON" \
      --served-olympics "$2" --repo-olympics "$SITE/worldstage/index.html" \
      --arcade-url "$3" 2>&1 )
}

expect_red() {  # expect_red <label> <limb> <output>
  local label="$1" limb="$2" out="$3"
  if grep -q "FAILING LIMBS:.*$limb" <<<"$out"; then
    echo "  ok    $label -> red on $limb"
  else
    echo "  BROKEN $label -> did NOT go red on $limb"
    echo "$out" | tail -4 | sed 's/^/         /'
    fails=$((fails+1))
  fi
}

echo "== baseline must be green =="
out="$(run "$WORK/served/games.json" "$WORK/served/worldstage.html" "$BASE_URL")"
if grep -q "limbs pass" <<<"$out" && ! grep -q "FAILING LIMBS" <<<"$out"; then
  echo "  ok    baseline green"
else
  echo "  BROKEN baseline is not green — every control below is meaningless"
  echo "$out" | tail -6 | sed 's/^/         /'
  exit 1
fi

echo "== knocking over each limb =="

# 1 games.json-bytes
python3 - "$WORK/served/games.json" "$WORK/nc1.json" <<'PY'
import json,sys
d=json.load(open(sys.argv[1])); d['strap']=str(d.get('strap',''))+' '
json.dump(d,open(sys.argv[2],'w'))
PY
expect_red "byte drift in served shelf" "games.json-bytes" "$(run "$WORK/nc1.json" "$WORK/served/worldstage.html" "")"

# 2 shelf-non-empty
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['games']=[];json.dump(d,open(sys.argv[2],'w'))" "$WORK/served/games.json" "$WORK/nc2.json"
expect_red "empty shelf served" "shelf-non-empty" "$(run "$WORK/nc2.json" "$WORK/served/worldstage.html" "")"

# 3 shelf-count
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['games']=d['games'][:-1];json.dump(d,open(sys.argv[2],'w'))" "$WORK/served/games.json" "$WORK/nc3.json"
expect_red "one entry short" "shelf-count" "$(run "$WORK/nc3.json" "$WORK/served/worldstage.html" "")"

# 4 marker-sole-holder
python3 - "$WORK/served/games.json" "$WORK/nc4.json" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]))
for e in d['games']:
    if not e['title'].startswith('NEW'):
        e['title']='NEW · '+e['title']; break
json.dump(d,open(sys.argv[2],'w'))
PY
expect_red "two games wear NEW·" "marker-sole-holder" "$(run "$WORK/nc4.json" "$WORK/served/worldstage.html" "")"

# 5 marker-matches-record
# This control was written against marker-is-olympics and was never retargeted
# when #127 replaced that limb with holder-record-readable + marker-matches-
# record. It had been asking for a limb name the verifier no longer emits, so it
# could only ever report BROKEN — a control gone stale against the thing it
# controls. Nothing is weakened by the move: the same mutation, the limb that
# replaced the one it named.
#
# The game to mis-mark is DERIVED from the record, never frozen here. A second
# frozen copy of the holder inside a harness is precisely the defect the record
# exists to prevent, and it would go stale the next time the marker moves —
# which is how this whole sequence started.
python3 - "$WORK/served/games.json" "$WORK/nc5.json" "$WORK/data/new-release-occupants.json" <<'PY'
import json,re,sys
d=json.load(open(sys.argv[1]))
held='/'+json.load(open(sys.argv[3]))['newReleaseHolder']+'/'
for e in d['games']:
    if e['title'].startswith('NEW'): e['title']=re.sub(r'^NEW\s*·\s*','',e['title'])
for e in d['games']:
    if e['href']!=held: e['title']='NEW · '+e['title']; break
json.dump(d,open(sys.argv[2],'w'))
PY
expect_red "marker on a game the record does not declare" "marker-matches-record" "$(run "$WORK/nc5.json" "$WORK/served/worldstage.html" "")"

# 6 olympics-bytes
cp "$WORK/served/worldstage.html" "$WORK/nc6.html"; printf '<!-- drift -->' >> "$WORK/nc6.html"
expect_red "served /worldstage/ drifted" "olympics-bytes" "$(run "$WORK/served/games.json" "$WORK/nc6.html" "")"

# 7 arcade-renders-shelf — THE node-count control.
# All 46 cards are appended; CSS gives them no box. Node counting says 46.
mkdir -p "$WORK/hidden/Games"
cp -r "$SITE/games" "$WORK/hidden/"
cp "$GAMES_JSON" "$WORK/hidden/Games/games.json"
python3 - "$WORK/hidden/games/index.html" <<'PY'
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
# Both containers: the browse structure moved from #allGrid to #genreSections,
# and this control's whole point is that the cards are PRESENT in the DOM and
# given no box. Hiding a selector that no longer matches makes the mutation a
# no-op — the cards kept rendering, the limb stayed green, and the self-test
# correctly reported a limb it could not knock over. A control that stops
# mutating is the most dangerous kind: it reports success about nothing.
s=s.replace('</head>','<style>#allGrid a.gcard,#genreSections a.gcard{display:none!important}</style></head>',1)
open(p,'w',encoding='utf-8').write(s)
PY
HIDDEN_URL="$(serve "$WORK/hidden")/games/"
out="$(run "$WORK/served/games.json" "$WORK/served/worldstage.html" "$HIDDEN_URL")"
expect_red "46 cards appended, none rendered" "arcade-renders-shelf" "$out"
if grep -qE 'arcade-renders-shelf +0 cards' <<<"$out"; then
  echo "        (measured 0 rendered against a DOM holding 46 — node counting would have passed)"
fi

# 8 arcade-no-script-error
mkdir -p "$WORK/throw/Games"
cp -r "$SITE/games" "$WORK/throw/"
cp "$GAMES_JSON" "$WORK/throw/Games/games.json"
python3 - "$WORK/throw/games/index.html" <<'PY'
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
s=s.replace('</head>','<script>setTimeout(function(){throw new Error("negative control")},50)</script></head>',1)
open(p,'w',encoding='utf-8').write(s)
PY
THROW_URL="$(serve "$WORK/throw")/games/"
expect_red "arcade throws" "arcade-no-script-error" "$(run "$WORK/served/games.json" "$WORK/served/worldstage.html" "$THROW_URL")"

# 9 holder-record-readable — the harness's own declared input, controlled.
# The limb that caught this harness has to keep being able to catch it. Take the
# record away and the verifier must still say so by name, loudly: an unreadable
# record is a failure of the harness, never a silent pass and never counted as a
# rejection. If a later change ever "fixed" the resolution by defaulting a
# missing record to something plausible, this control is what refuses it.
mv "$WORK/data/new-release-occupants.json" "$WORK/record.parked"
expect_red "declared record absent" "holder-record-readable" "$(run "$WORK/served/games.json" "$WORK/served/worldstage.html" "")"
mv "$WORK/record.parked" "$WORK/data/new-release-occupants.json"

# ---- 10-12 J92 (R5): the play-shelf derivation, controlled --------------------
# The page the play origin serves at /games/ since #268 is not $SITE/games: it
# is static .game-card articles in #game-grid, a #play-data dataset, and every
# series collapsed onto its LEAD card (the first games-group member), the other
# catalogue editions riding on it as links. With --catalogue-url the verifier
# derives, from that dataset, expected cards = catalogue routes - non-lead
# catalogue editions, and requires the count line to name the games-group
# count, not the route total. None of that is proven by the $SITE/games
# fixtures above, which carry no dataset and run with no catalogue.
#
# So a play-shelf fixture is built FROM the shelf passed in, nothing typed:
# every shelf game is a catalogue route, two activities and one staff row are
# added, and the first two shelf games are declared a series. The page must
# therefore render (N+3)-1 cards and name N in its count line. Baseline green,
# then three plants: a third edition declared in the dataset while the page
# keeps its cards (expected drops, rendered does not) must red
# arcade-renders-shelf; a count line naming the route total must red
# arcade-countline; a page with no dataset must red shelf-dataset-readable.
echo "== play-shelf derivation (J92 R5): baseline must be green =="
mkdir -p "$WORK/play/games" "$WORK/play/data"
python3 - "$GAMES_JSON" "$WORK/play" <<'PY'
import json,sys,html
shelf=json.load(open(sys.argv[1]))['games']; out=sys.argv[2]
games=[{'id':'game-%d'%i,'route':e['href'],'title':e['title'],'group':'games'} for i,e in enumerate(shelf,1)]
extra=[{'id':'game-a1','route':'/fixture-activity-one/','title':'Activity one','group':'activities'},
       {'id':'game-a2','route':'/fixture-activity-two/','title':'Activity two','group':'activities'},
       {'id':'game-s1','route':'/fixture-staff-one/','title':'Staff one','group':'staff'}]
rows=games+extra
series={'Pair':[games[0]['id'],games[1]['id']]}
for r in rows:
    if r['id'] in series['Pair']: r['editions']=list(series['Pair'])
data={'counts':{'games':len(games),'activities':2,'staff':1},'catalogue':len(games),'genres':[],'series':series,'games':rows}
def card(r,more=''):
    return '<article class="game-card" data-card="%s"><h4>%s</h4><a href="%s">Play</a>%s</article>'%(r['id'],html.escape(r['title']),html.escape(r['route']),more)
lead,nonlead=games[0],games[1]
cards=[card(lead,'<ul class="card-editions"><li><a href="%s">Play</a></li></ul>'%html.escape(nonlead['route']))]+[card(r) for r in games[2:]]+[card(r) for r in extra]
page=('<!doctype html><html><head><meta charset="utf-8"><title>play-shelf fixture</title>'
      '<style>.game-card{display:block;min-height:40px;border:1px solid #000;margin:4px}</style></head><body>'
      '<p id="result-count" role="status">%d games</p><div id="game-grid">%s</div>'
      '<script id="play-data" type="application/json">%s</script></body></html>')%(len(games),''.join(cards),json.dumps(data).replace('<','\\u003c'))
open(out+'/games/index.html','w',encoding='utf-8').write(page)
cat={'games':[{'id':r['id'],'route':r['route'],'title':r['title']} for r in games],
     'activities':[{'id':r['id'],'route':r['route']} for r in extra[:2]],
     'staff':[{'id':extra[2]['id'],'route':extra[2]['route']}]}
json.dump(cat,open(out+'/data/domain-catalogue.json','w'))
print('        fixture: %d catalogue routes, %d cards rendered (1 non-lead edition), count line names %d'%(len(rows),len(cards),len(games)))
PY
PLAY_URL="$(serve "$WORK/play")"

run_cat() {  # run_cat <served-games> <served-olympics> <arcade-url> <catalogue-url>
  ( cd "$WORK/run" && node verify_olympics_live.mjs \
      --served-games "$1" --repo-games "$GAMES_JSON" \
      --served-olympics "$2" --repo-olympics "$SITE/worldstage/index.html" \
      --arcade-url "$3" --catalogue-url "$4" 2>&1 )
}

out="$(run_cat "$WORK/served/games.json" "$WORK/served/worldstage.html" "$PLAY_URL/games/" "$PLAY_URL/data/domain-catalogue.json")"
if grep -q "limbs pass" <<<"$out" && ! grep -q "FAILING LIMBS" <<<"$out" && grep -q "PASS  shelf-dataset-readable" <<<"$out"; then
  echo "  ok    play-shelf baseline green"
  grep -E 'arcade-renders-shelf|arcade-countline' <<<"$out" | sed 's/^/       /'
else
  echo "  BROKEN play-shelf baseline is not green - the three controls below are meaningless"
  echo "$out" | tail -8 | sed 's/^/         /'
  fails=$((fails+1))
fi

echo "== knocking over the derivation =="

# 10 arcade-renders-shelf - a THIRD edition planted in the dataset, no card removed.
# Expected drops by one; the page still renders every card; the limb must say so.
cp -r "$WORK/play" "$WORK/play-edition"
python3 - "$WORK/play-edition/games/index.html" <<'PY'
import json,re,sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
m=re.search(r'<script id="play-data" type="application/json">(.*?)</script>',s,re.S)
d=json.loads(m.group(1)); third=[g['id'] for g in d['games'] if g['group']=='games' and g['id'] not in d['series']['Pair']][0]
d['series']['Pair'].append(third)
s=s[:m.start(1)]+json.dumps(d).replace('<','\\u003c')+s[m.end(1):]
open(p,'w',encoding='utf-8').write(s)
PY
EDITION_URL="$(serve "$WORK/play-edition")"
expect_red "a third edition planted in the dataset, no card removed" "arcade-renders-shelf" \
  "$(run_cat "$WORK/served/games.json" "$WORK/served/worldstage.html" "$EDITION_URL/games/" "$EDITION_URL/data/domain-catalogue.json")"

# 11 arcade-countline - the count line names the ROUTE total instead of the games-group count.
cp -r "$WORK/play" "$WORK/play-countline"
python3 - "$WORK/play-countline/games/index.html" <<'PY'
import json,re,sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
d=json.loads(re.search(r'<script id="play-data" type="application/json">(.*?)</script>',s,re.S).group(1))
total=sum(d['counts'].values())
s2=re.sub(r'(<p id="result-count" role="status">)\d+ games',lambda m:m.group(1)+str(total)+' games',s,count=1)
assert s2!=s
open(p,'w',encoding='utf-8').write(s2)
PY
COUNTLINE_URL="$(serve "$WORK/play-countline")"
expect_red "count line names the route total" "arcade-countline" \
  "$(run_cat "$WORK/served/games.json" "$WORK/served/worldstage.html" "$COUNTLINE_URL/games/" "$COUNTLINE_URL/data/domain-catalogue.json")"

# 12 shelf-dataset-readable - the page carries no #play-data, so nothing can be derived.
cp -r "$WORK/play" "$WORK/play-nodata"
python3 - "$WORK/play-nodata/games/index.html" <<'PY'
import re,sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
s2=re.sub(r'<script id="play-data" type="application/json">.*?</script>','',s,count=1,flags=re.S)
assert s2!=s
open(p,'w',encoding='utf-8').write(s2)
PY
NODATA_URL="$(serve "$WORK/play-nodata")"
expect_red "no #play-data on the shelf" "shelf-dataset-readable" \
  "$(run_cat "$WORK/served/games.json" "$WORK/served/worldstage.html" "$NODATA_URL/games/" "$NODATA_URL/data/domain-catalogue.json")"

# ---- 13-14 PLAY-D2: the front page shape, controlled ---------------------------
# A dataset carrying Pick-a-game packs and moods marks the D2 page: one card per
# catalogue game (a series is NOT collapsed), the classroom activities listed in
# the Teacher corner rather than as cards, no staff row on the page. Expected
# cards = the games-group count. Built from the same fixture, nothing typed.
# Baseline green, then: one card dropped must red arcade-renders-shelf, and the
# series rule leaking back (a non-lead edition riding on its lead card) must too.
echo "== play-shelf derivation (PLAY-D2): baseline must be green =="
cp -r "$WORK/play" "$WORK/play-d2"
python3 - "$WORK/play-d2/games/index.html" <<'PY'
import json,re,sys,html
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
d=json.loads(re.search(r'<script id="play-data" type="application/json">(.*?)</script>',s,re.S).group(1))
d['packs']=[]; d['moods']=[]
games=[r for r in d['games'] if r['group']=='games']; acts=[r for r in d['games'] if r['group']=='activities']
d['games']=games+acts
card=lambda r:'<article class="card card-sm game-card" data-card="%s" data-games="%s"><a class="card-link" href="%s" data-play="%s">%s</a></article>'%(r['id'],r['id'],html.escape(r['route']),r['id'],html.escape(r['title']))
teacher='<details id="classroom"><summary>Teacher corner</summary><ul>%s</ul></details>'%''.join('<li data-activity="%s"><a href="%s" data-play="%s">%s</a></li>'%(r['id'],html.escape(r['route']),r['id'],html.escape(r['title'])) for r in acts)
page=('<!doctype html><html><head><meta charset="utf-8"><title>play-shelf D2 fixture</title>'
      '<style>.game-card{display:block;min-height:40px;border:1px solid #000;margin:4px}</style></head><body>'
      '<p id="result-count" role="status">%d games</p><div id="game-grid">%s</div>%s'
      '<script id="play-data" type="application/json">%s</script></body></html>')%(len(games),''.join(card(r) for r in games),teacher,json.dumps(d).replace('<','\\u003c'))
open(p,'w',encoding='utf-8').write(page)
print('        D2 fixture: %d catalogue games, %d cards, %d Teacher-corner activities'%(len(games),len(games),len(acts)))
PY
D2_URL="$(serve "$WORK/play-d2")"
out="$(run_cat "$WORK/served/games.json" "$WORK/served/worldstage.html" "$D2_URL/games/" "$D2_URL/data/domain-catalogue.json")"
if grep -q "limbs pass" <<<"$out" && ! grep -q "FAILING LIMBS" <<<"$out" && grep -q "PASS  arcade-renders-shelf" <<<"$out"; then
  echo "  ok    play-shelf D2 baseline green"
  grep -E 'arcade-renders-shelf|arcade-countline' <<<"$out" | sed 's/^/       /'
else
  echo "  BROKEN play-shelf D2 baseline is not green - the controls below are meaningless"
  echo "$out" | tail -8 | sed 's/^/         /'
  fails=$((fails+1))
fi
cp -r "$WORK/play-d2" "$WORK/play-d2-drop"
python3 - "$WORK/play-d2-drop/games/index.html" <<'PY'
import re,sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
s2=re.sub(r'<article class="card card-sm game-card"[^>]*>.*?</article>','',s,count=1,flags=re.S)
assert s2!=s
open(p,'w',encoding='utf-8').write(s2)
PY
D2DROP_URL="$(serve "$WORK/play-d2-drop")"
expect_red "PLAY-D2: one catalogue card dropped" "arcade-renders-shelf" \
  "$(run_cat "$WORK/served/games.json" "$WORK/served/worldstage.html" "$D2DROP_URL/games/" "$D2DROP_URL/data/domain-catalogue.json")"
cp -r "$WORK/play-d2" "$WORK/play-d2-collapse"
python3 - "$WORK/play-d2-collapse/games/index.html" <<'PY'
import json,re,sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
d=json.loads(re.search(r'<script id="play-data" type="application/json">(.*?)</script>',s,re.S).group(1))
second=d['series']['Pair'][1]
s2=re.sub(r'<article class="card card-sm game-card" data-card="%s"[^>]*>.*?</article>'%re.escape(second),'',s,count=1,flags=re.S)
assert s2!=s
open(p,'w',encoding='utf-8').write(s2)
PY
D2COLLAPSE_URL="$(serve "$WORK/play-d2-collapse")"
expect_red "PLAY-D2: a series edition collapsed onto its lead" "arcade-renders-shelf" \
  "$(run_cat "$WORK/served/games.json" "$WORK/served/worldstage.html" "$D2COLLAPSE_URL/games/" "$D2COLLAPSE_URL/data/domain-catalogue.json")"

echo
if [ "$fails" -eq 0 ]; then
  echo "SELF-TEST PASS — every limb proven able to exit non-zero"
  exit 0
fi
echo "SELF-TEST FAIL — $fails limb(s) could not be knocked over"
exit 1
