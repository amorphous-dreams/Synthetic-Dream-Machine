import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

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
            original = Path.read_bytes
            def guarded(path):
                self.assertNotIn('5bbead2c', str(path))
                return original(path)
            with patch.object(Path, 'read_bytes', guarded):
                result = select_window(root, date(2026, 12, 30))
            self.assertEqual({x['path'] for x in result['taken']}, {'first.jsonl', 'last.jsonl'})
            self.assertEqual({x['path'] for x in result['left_out']}, {'before.jsonl', 'after.jsonl', 'missing.jsonl'})
            self.assertEqual(result['refused'], [{'path': '5bbead2c-sealed.jsonl', 'reason': 'excluded-session'}])


if __name__ == '__main__':
    unittest.main()
