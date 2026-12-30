"""Offline controls for the Site pin selected by the Play publication."""
import base64
import json
from pathlib import Path
import unittest
from unittest.mock import Mock

from publication_bytes import PRE_GUIDE_PINS, REPOS, play_additions
from lib.publication_artifacts import Inconclusive


# Pinned 2026-12-24 for the first revision carrying the reviewed guide.
PIN = 'c55027f4894f2ec1ce1fdb814ccc6073e9743df9'
REGISTRY = 'domain-split/play/additions.json'


def client_for(document):
    data = json.dumps(document).encode()
    client = Mock()
    client.read.return_value = {
        'path': REGISTRY, 'encoding': 'base64', 'size': len(data),
        'content': base64.b64encode(data).decode(),
    }
    return client


class PlayPinTests(unittest.TestCase):
    def test_only_reads_registry_at_play_site_pin(self):
        registry = json.loads((Path(__file__).resolve().parents[2] / REGISTRY).read_text())
        client = client_for(registry)
        self.assertEqual(play_additions(client, PIN), [row['url'] for row in registry['items']])
        client.read.assert_called_once_with(f"/repos/{REPOS['site']}/contents/{REGISTRY}?ref={PIN}")

    def test_pre_guide_pin_stays_pending_even_if_it_has_additions(self):
        client = Mock()
        for pin in PRE_GUIDE_PINS:
            with self.subTest(pin=pin), self.assertRaisesRegex(Inconclusive, 'PENDING'):
                play_additions(client, pin)
        client.read.assert_not_called()

    def test_invalid_registry_cannot_supply_the_expected_grid(self):
        good = {'id': 'boardroom', 'url': '/boardroom/'}
        for items in (None, [], [good, good], [dict(good, url='/townlife/')],
                      [dict(good, url='https://invalid.example/boardroom/')]):
            with self.subTest(items=items), self.assertRaises(Inconclusive):
                play_additions(client_for({'schema': 1, 'items': items}), PIN)


if __name__ == '__main__':
    unittest.main()
