#!/usr/bin/env python3
"""Select Claude JSONL files by the event time of their last readable entry."""
from __future__ import annotations

import os
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

from trial_inventory import event_time, object_entries

EXCLUDED_SESSION = "5bbead2c"


def select_window(root: Path, end_date: date) -> dict[str, list[dict[str, str]]]:
    """Return paths relative to root; both boundary calendar dates count in UTC."""
    if EXCLUDED_SESSION in str(root.resolve()).lower():
        raise ValueError("excluded session root")
    if not root.is_dir():
        raise ValueError("session root must be a directory")
    start = datetime.combine(end_date - timedelta(days=89), time.min, timezone.utc)
    end = datetime.combine(end_date + timedelta(days=1), time.min, timezone.utc)
    result: dict[str, list[dict[str, str]]] = {"taken": [], "left_out": [], "refused": []}
    for directory, subdirs, names in os.walk(root, followlinks=False):
        subdirs[:] = sorted(d for d in subdirs if not (Path(directory) / d).is_symlink())
        for name in sorted(names):
            path = Path(directory) / name
            if not name.endswith('.jsonl') or path.is_symlink() or not path.is_file():
                continue
            relative = path.relative_to(root).as_posix()
            if EXCLUDED_SESSION in relative.lower():
                result['refused'].append({'path': relative, 'reason': 'excluded-session'})
                continue
            try:
                entries, _ = object_entries(path.read_bytes())
            except OSError:
                result['refused'].append({'path': relative, 'reason': 'unreadable'})
                continue
            stamp = event_time(entries[-1].get('timestamp')) if entries else None
            if stamp is None:
                result['left_out'].append({'path': relative, 'reason': 'no-readable-last-entry-time'})
            elif start <= stamp < end:
                result['taken'].append({'path': relative, 'reason': 'within-window'})
            else:
                result['left_out'].append({'path': relative, 'reason': 'outside-window'})
    return result
