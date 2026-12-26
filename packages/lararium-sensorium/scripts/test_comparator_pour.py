import json
import os
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from comparator_pour import pour, prepare_root


class PourTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.sessions = self.base / 'sessions'
        self.sessions.mkdir()
        self.scratch = self.base / 'scratch'
        self.house = self.base / 'house'
        self.env = patch.dict(os.environ, {'LAR_ROOT': str(self.house),
                                           'MEMPALACE_EMBEDDING_API_URL': 'https://invalid.example'}, clear=False)
        self.env.start()
        self.addCleanup(self.env.stop)
        self.executable = self.base / 'mempalace'
        self.executable.write_text('''#!/usr/bin/python3
import json, os, pathlib, sys
assert os.environ['MEMPALACE_EMBEDDING_MODEL'] == 'minilm'
assert os.environ['HF_HUB_OFFLINE'] == '1'
assert 'MEMPALACE_EMBEDDING_API_URL' not in os.environ
assert sys.argv[1] == '--palace' and sys.argv[3] == 'mine'
assert '--mode' in sys.argv and 'convos' in sys.argv and '--include-subagents' in sys.argv and '--direct' in sys.argv
assert sys.argv[sys.argv.index('--backend') + 1] == 'chroma'
palace = pathlib.Path(sys.argv[2])
palace.mkdir()
intake = pathlib.Path(sys.argv[4])
(palace / 'files.json').write_text(json.dumps(sorted(str(p.relative_to(intake)) for p in intake.rglob('*.jsonl'))))
print('  Drawers filed: 2')
''')
        self.executable.chmod(0o700)

    def session(self, name, timestamp):
        (self.sessions / name).write_text(json.dumps({'timestamp': timestamp, 'message': {'content': 'invented'}}) + '\n')

    def test_second_run_and_trim_rebuild(self):
        self.session('one.jsonl', '2026-10-02T01:00:00Z')
        self.session('two.jsonl', '2026-12-30T01:00:00Z')
        self.session('5bbead2c.jsonl', '2026-12-30T01:00:00Z')
        first = pour(self.sessions, self.scratch, date(2026, 12, 30), str(self.executable))
        self.assertEqual(first['drawers_made'], 2)
        self.assertGreater(first['peak_rss_kib'], 0)
        self.assertEqual(first['refused'][0]['reason'], 'excluded-session')
        self.assertEqual(json.loads((Path(first['palace']) / 'files.json').read_text()), ['one.jsonl', 'two.jsonl'])
        second = pour(self.sessions, self.scratch, date(2026, 12, 30), str(self.executable))
        self.assertEqual(second['drawers_made'], 0)
        self.assertFalse(second['rebuilt'])
        self.assertEqual(first['palace'], second['palace'])
        third = pour(self.sessions, self.scratch, date(2027, 1, 1), str(self.executable))
        self.assertTrue(third['rebuilt'])
        self.assertEqual(json.loads((Path(third['palace']) / 'files.json').read_text()), ['two.jsonl'])
        # One generation at rest: the old palace leaves once the new pointer stands,
        # and no copy of the session files outlives the mining.
        self.assertFalse(Path(first['palace']).exists())
        self.assertEqual([p.name for p in (self.scratch / 'generations').iterdir()],
                         [Path(third['palace']).parent.name])
        self.assertFalse((Path(third['palace']).parent / 'intake').exists())
        self.assertEqual(json.loads((self.scratch / 'receipt.json').read_text()), third)
        self.assertTrue((self.sessions / 'one.jsonl').exists())

    def test_scratch_rejects_house_source_and_existing_data(self):
        with self.assertRaises(ValueError):
            prepare_root(self.house / 'sensoriums' / 'memory' / 'scratch', self.sessions)
        with self.assertRaises(ValueError):
            prepare_root(self.sessions / 'scratch', self.sessions)
        occupied = self.base / 'occupied'
        occupied.mkdir()
        (occupied / 'keep').write_text('untouched')
        with self.assertRaises(ValueError):
            prepare_root(occupied, self.sessions)
        self.assertEqual((occupied / 'keep').read_text(), 'untouched')

    def test_failed_mine_keeps_current_generation(self):
        self.session('one.jsonl', '2026-12-30T01:00:00Z')
        first = pour(self.sessions, self.scratch, date(2026, 12, 30), str(self.executable))
        self.session('two.jsonl', '2026-12-30T01:00:00Z')
        self.executable.write_text('#!/bin/sh\nexit 1\n')
        with self.assertRaises(RuntimeError):
            pour(self.sessions, self.scratch, date(2026, 12, 30), str(self.executable))
        self.assertEqual((self.scratch / 'current').resolve(), Path(first['palace']).parent)
        self.assertEqual(json.loads((self.scratch / 'receipt.json').read_text()), first)
        # The failed attempt leaves no copy of the session files behind.
        self.assertEqual([p.name for p in (self.scratch / 'generations').iterdir()],
                         [Path(first['palace']).parent.name])


if __name__ == '__main__':
    unittest.main()
