import json
import os
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

import comparator_window
from comparator_window import select_window


class WindowTest(unittest.TestCase):
    def test_window_and_exclusion(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for name, stamp in {
                'first': '2026-10-02T00:00:00Z', 'last': '2026-12-30T23:59:59Z',
                'before': '2026-10-01T23:59:59Z', 'after': '2026-12-31T00:00:00Z',
                'missing': None, '5bbead2c-sealed': '2026-12-30T00:00:00Z',
            }.items():
                (root / (name + '.jsonl')).write_text(json.dumps({'timestamp': stamp}) + '\n')
            original = comparator_window.open_session
            def guarded(root, relative):
                self.assertNotIn('5bbead2c', str(relative))
                return original(root, relative)
            with patch.object(comparator_window, 'open_session', guarded):
                result = select_window(root, date(2026, 12, 30))
            self.assertEqual({x['path'] for x in result['taken']}, {'first.jsonl', 'last.jsonl'})
            self.assertEqual({x['path'] for x in result['left_out']}, {'before.jsonl', 'after.jsonl', 'missing.jsonl'})
            self.assertEqual(result['refused'], [{'path': '5bbead2c-sealed.jsonl', 'reason': 'excluded-session'}])
            os.utime(root / 'before.jsonl', (2000000000, 2000000000))
            self.assertEqual(select_window(root, date(2026, 12, 30)), result)

    def test_last_entry_and_symlink_refusal(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / 'session.jsonl'
            path.write_text(json.dumps({'timestamp': '2026-12-01T00:00:00Z'}) + '\n' +
                            json.dumps({'timestamp': '2026-01-01T00:00:00Z'}) + '\n')
            (root / 'link.jsonl').symlink_to(path)
            result = select_window(root, date(2026, 12, 30))
            self.assertEqual(result['left_out'][0]['reason'], 'outside-window')
            self.assertEqual(result['refused'][0]['reason'], 'symlink-file')

    def test_excluded_directory_and_source_root_are_not_read(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            excluded = root / '5bbead2c-session'
            excluded.mkdir()
            (excluded / 'child.jsonl').write_text('not a session')
            with patch.object(comparator_window, 'open_session', side_effect=AssertionError('opened')):
                result = select_window(root, date(2026, 12, 30))
                self.assertEqual(result['refused'][0]['path'], excluded.name)
                with self.assertRaises(ValueError):
                    select_window(excluded, date(2026, 12, 30))


if __name__ == '__main__':
    unittest.main()
