"""Render eight reviewed Art pages without rewriting their curriculum sources."""
from hashlib import sha256
from html import escape, unescape
import json
import re

# SHA-256 of the exact repository path -> source hash, reviewed HTML hash and
# music lesson number (None for the six unit lessons). The output hash applies
# before the normal navigation and usage scripts are added.
REVIEW = {
    # Music lesson downloads, reviewed 20 December 2026. Each pinned pair binds
    # the curriculum source to its accessible links and three print choices.
    'ae3feece3dbe0304f5a31e82e11566b2a5084edd3c1255e7c30233f02d5c8ad1': (
        ('ca1f0751e0468f4fdbb9b704d092a177a3d80301c91ae22169b412a21d5dd217',
         '66bf01b8ac6f340d4872d667d8fc6d3c794ef681789dc703a7150efcd5cc9249'),
        'aa61aa93a7a237c1923c56a0614ba03f8d42f98388cdb44c6a3c63da1e567919', 1),
    '37b9196e50647b85b104c98dedcd17d6db66d29479bdbf158743a6c1475b169f': (
        ('7682e8254eff47f426f74941f1de57e258796fb6308570fcf77200a3ffc60083',
         'c18e9583320f10686de1798f26aeec3002b94f5d4eb73a6474aaf3ae26e92e06'),
        '219114fc53b4a9314afd20b06f955fccefdc641f71c318ec135df68ee683bd75', 2),
    # First three unit pages. The expected public bytes repair the catalogue
    # links and titles while preserving the lesson configuration.
    '3251a0f5eab172ed7e39d5f1235339ba6341676a3d0e3530c9f43f72f4ab3e24': (
        '737cf7f50316007cb24c5cd06830739a0fe825a59e9bfdff2b1b22ab7f7786ab',
        '85b8b8ec242d3af3f668defe4c0375022921d9e43c4340e9c9ccf9a5d53e072d', None),
    '0f84771c951586a2f9990b400da076943594ab942256827285378fcbd74ec63f': (
        '8f8c067ed3a7d810dae6940e4f1f8d4528f5f8ba456774324649e1c3c67ddead',
        'ae2dc43017a7dc51929bc2241b08281befdfabb6f3b7ab09d9d4af0c7c732e13', None),
    'ee1e11073bb50216a168270ee04e45d1eeaa8a81b6813ac67d711dab4236e4b3': (
        '87b4dc295212b2b065d372867dad3856c1c47e4afed066665b31dcaf858ca1d8',
        '678a60f60f93821a51e49cdd3fadfdf08fb9e9ebc53c95f7d1e7e3f710b85a4d', None),
    # Remaining three unit pages. Each pin guards a distinct source and its
    # reviewed public rendering before navigation is added.
    'f2f9104b93118399a9e5d551c6891b4fc1b5aa67a75775a46c4762087e9164de': (
        'a85a887d80a851942284cdf72468df1c1ba8c4fb49b96eadc551d9a3b0d383cb',
        '0da7c8193a57730d408d01aacd98e91ac804528b0913dffa13350f04e5cd8dea', None),
    'aa4a25c660cca505ba9f32ac777ae24deddcdd33286f6c8e1930fd4309eefcca': (
        '94465dafdc426486c9b04f7d041abeeed66204048afde34c8dcfcac8867a9f5c',
        '1271a9262edb96514c7165f57352032d3df9b926e3a713bfb93c2dacff70189a', None),
    '343054e9f13d45fb3bafbfedbdcbe018851c36c575ca81dd65981e68dcc86784': (
        'bca00b03ca5909124623de42e2ed5a5bf81b41e8cd975bcd8917d06d8583c28c',
        '9ee0963b651fb24c78e42e6ad21cb8d6da3e40619de106ec41136d0e7dbb40f6', None),
}


def _change(text, before, after, count=1):
    if text.count(before) != count:
        raise ValueError('Unexpected Art publication marker count')
    return text.replace(before, after)


def _once(text, pattern, replacement):
    result, count = re.subn(pattern, replacement, text)
    if count != 1:
        raise ValueError('Expected one Art publication marker')
    return result


def _print_choices(text):
    # Keep the stored tier values and the independent-work stage unchanged.
    for marker, count in [('>▲ {}', 3), ('Exit (▲ {})', 1), ('>{} pupil pack', 1),
                          ('class="paper-pathway">{}', 24), ('>Print {} pack', 1)]:
        text = _change(text, marker.format('Independent'), marker.format('Guided'), count)
    for marker, count in [('>★ {}', 3), ('Exit (★ {})', 1), ('>{} pupil pack', 1),
                          ('class="paper-pathway">{}', 18), ('>Print {} pack', 1)]:
        text = _change(text, marker.format('Aspire'), marker.format('Independent'), count)
    for joiner, count in [(' · ', 5), (', ', 1)]:
        text = _change(text, 'Independent' + joiner + 'Aspire', 'Guided' + joiner + 'Independent', count)
    text = _change(text, 'Independent or Aspire packs', 'Guided or Independent packs')
    marker = '  window.buildAdaptedPupilPrint = '
    text = _change(text, marker, """  function publicTierLabel(tier) {
    if (tier === 'Supported') return 'Supported';
    if (tier === 'Aspire') return 'Independent';
    return 'Guided';
  }

""" + marker)
    text = _change(text, "safeDisp + ' · ' + (tierName || 'Independent')",
                   "safeDisp + ' · ' + publicTierLabel(tierName)")
    text = _change(text, "disp + ' · ' + tier;", "disp + ' · ' + publicTierLabel(tier);")
    return _change(text, "'Standard ' + tier + ' chunked set'", "publicTierLabel(tier) + ' pack'")


def _score_choices(text):
    if 'href="../../../index.html"' in text:
        text = _change(text, 'href="../../../index.html"', 'href="../../../../index.html"')
    text = _change(text, 'Independent: keep your own part.', 'Guided: follow the score and keep your own part.')
    text = _change(text, 'Aspire: add repeats, comparison or a cue.',
                   'Independent: add a repeat, compare two attempts or give a cue.')
    for end in ('</a>', '</h2>'):
        text = _change(text, '>Independent' + end, '>Guided' + end)
        text = _change(text, '>Aspire' + end, '>Independent' + end)
    text = _change(text, 'GROW uses Independent as the starting route. Offer Supported and optional Aspire without changing the weekly outcome.',
                   'Start TRACK with the Guided task. Offer Supported or Independent to suit each pupil. Keep the weekly outcome the same.')
    for marker, count in [('{} · Creative Arts', 18), ('Creative Arts · {}', 1),
                          ('Week 2 · {}</title>', 1), ('the award · {} ·', 1)]:
        text = _change(text, marker.format('GROW'), marker.format('TRACK'), count)
    return text


def _music(text, lesson, stem):
    text = _print_choices(text) if lesson == 1 else _score_choices(text)
    labels = {'Tier Pack Independent': 'Tier Pack Guided', 'Tier Pack Aspire': 'Tier Pack Independent'}
    targets = set()

    def download(match):
        filename, kind, caption = match.groups()
        if not filename.startswith(stem + '_') or filename in targets:
            raise ValueError('Unexpected Art download target')
        targets.add(filename)
        caption = labels.get(caption, caption)
        label = escape(f'{unescape(caption)} · Art lesson {lesson} · {kind.upper()}')
        return f'<a href="{filename}" aria-label="{label}">{caption}</a>'

    # The previous source numbered files in a print folder. Current pages
    # point directly to the ten pupil files, already omitting staff material.
    if lesson == 1:
        text = _change(text, 'Download the whole lesson pack (zip)', 'Staff: download the whole lesson pack (ZIP)')
    if 'Staff%20only/' in text:
        notice = '<span>Staff can find answers, the TA brief, the cover plan and editable files in the staff pack.</span>'
        text = _once(text, r'<a href="Staff%20only/[^"]+_Staff_Answers.pdf">Staff Answers</a>', notice)
        staff = r'<a href="Staff%20only/[^"]+">[^<]+</a>'
        if lesson == 1:
            staff = r'<li style="margin:4px 0">' + staff + '</li>'
        text, removed = re.subn(staff, '', text)
        if removed != 3:
            raise ValueError('Unexpected Art staff links')
    text = re.sub(r'<a href="(?:\d{2}%20)?([^"/]+\.(pdf|pptx|docx))"(?: aria-label="[^"]+")?>([^<>]+)</a>', download, text)
    if len(targets) != 10:
        raise ValueError('Expected ten distinct pupil downloads per Art lesson')
    return text


def _local_examples(text):
    text = _once(text, r'His paintings show working people from [^,<]+, with big rounded figures and warm colours\.',
                 'He paints local working people using rounded figures and warm colours.')
    text = _once(text, r'[^<>\s]+ link: (<b>[^<]+</b>) \(2010\) at [^,<]+, [^,<]+, made with',
                 r'A local example is \1 (2010), a dockside sculpture made with')
    text = _once(text, r', the first of the [^<.]+ Valley Giants\.', '.')
    text = _once(text, r'painter · born [^<]+ 1956', 'painter · born locally in 1956')
    return _once(text, r'Grew up on [^<]+ and worked in the shipyards before art school in [A-Za-z]+; his pictures',
                 'He grew up locally and worked in the shipyards before going to art school. His pictures')


def _unit(text):
    text = _change(text, 'href="../../../../index.html"', 'href="../../index.html"')
    config, = re.findall(r'<script type="application/json" id="lesson-config">(.*?)</script>', text)
    record = json.loads(config)
    week = record['week']
    if week == 3:
        text = _local_examples(text)
    else:
        heading = escape(f"SUMMIT Art · Week {week} · {record['title']}")
        # Only the page title, never the titles inside the diagrams.
        head, body = text.split('</head>')
        head = _once(head, r'<title>[^<]+</title>', '<title>' + heading + '</title>')
        text = head + '</head>' + body
        text = _once(text, r' data-page-title="[^"]+"', ' data-page-title="' + heading + '"')

    # Preserve the source metadata, route IDs and print keys byte for byte.
    left, right = text.split(config)
    slot = record['slot'].removeprefix('Art · ')
    def labels(part):
        return (part.replace(slot, 'Silver award, Unit 1')
                .replace(slot.replace('Silver Unit', 'Silver, Unit'), 'Silver award, Unit 1')
                .replace('LAUNCH Art ·', 'SUMMIT Art ·').replace('LAUNCH · Art ·', 'SUMMIT · Art ·')
                .replace('Standard · ', 'Guided · ').replace('>Standard</b>', '>Guided</b>')
                .replace('>Stretch</b>', '>Independent</b>')
                .replace('Stretch · as Standard, and ', 'Independent · complete the Guided task, then ')
                .replace('As Standard, and ', 'Complete the Guided task, then '))
    return labels(left) + config + labels(right)


def reviewed_art_copy(relative, source, text):
    review = REVIEW.get(sha256(relative.encode()).hexdigest())
    if review is None:
        return text
    original, expected, music = review
    accepted = original if isinstance(original, tuple) else (original,)
    if sha256(source.read_bytes()).hexdigest() not in accepted:
        raise ValueError('Art source changed. Review before publishing.')
    result = _music(text, music, source.stem) if music else _unit(text)
    if sha256(result.encode()).hexdigest() != expected:
        raise ValueError('Art rendering differs from the reviewed copy.')
    return result
