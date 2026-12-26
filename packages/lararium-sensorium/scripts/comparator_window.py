#!/usr/bin/env python3
"""Select Claude JSONL files by the event time of their last readable entry."""
from __future__ import annotations

import os
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from contextlib import contextmanager

from trial_inventory import event_time, object_entries

EXCLUDED_SESSION = "5bbead2c"


@contextmanager
def open_session(root: Path, relative: Path):
    """Open beneath root without following a swapped directory or file symlink."""
    if relative.is_absolute() or '..' in relative.parts or not relative.parts:
        raise ValueError('invalid session path')
    directory = os.open(root, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        for part in relative.parts[:-1]:
            child = os.open(part, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=directory)
            os.close(directory)
            directory = child
        fd = os.open(relative.parts[-1], os.O_RDONLY | os.O_NOFOLLOW, dir_fd=directory)
        with os.fdopen(fd, 'rb') as stream:
            yield stream
    finally:
        os.close(directory)


def select_window(root: Path, end_date: date) -> dict[str, list[dict[str, str]]]:
    """Return paths relative to root; both boundary calendar dates count in UTC."""
    if EXCLUDED_SESSION in str(root.resolve()).lower():
        raise ValueError("excluded session root")
    if not root.is_dir():
        raise ValueError("session root names something other than a directory")
    start = datetime.combine(end_date - timedelta(days=89), time.min, timezone.utc)
    end = datetime.combine(end_date + timedelta(days=1), time.min, timezone.utc)
    result: dict[str, list[dict[str, str]]] = {"taken": [], "left_out": [], "refused": []}
    for directory, subdirs, names in os.walk(root, followlinks=False):
        for name in subdirs:
            if EXCLUDED_SESSION in name.lower():
                result['refused'].append({'path': (Path(directory) / name).relative_to(root).as_posix(),
                                          'reason': 'excluded-session'})
            elif (Path(directory) / name).is_symlink():
                result['refused'].append({'path': (Path(directory) / name).relative_to(root).as_posix(),
                                          'reason': 'symlink-directory'})
        subdirs[:] = sorted(d for d in subdirs if EXCLUDED_SESSION not in d.lower()
                            and not (Path(directory) / d).is_symlink())
        for name in sorted(names):
            path = Path(directory) / name
            if not name.endswith('.jsonl'):
                continue
            relative = path.relative_to(root).as_posix()
            if EXCLUDED_SESSION in relative.lower():
                result['refused'].append({'path': relative, 'reason': 'excluded-session'})
                continue
            if path.is_symlink():
                result['refused'].append({'path': relative, 'reason': 'symlink-file'})
                continue
            if not path.is_file():
                result['refused'].append({'path': relative, 'reason': 'not-a-regular-file'})
                continue
            try:
                last = None
                with open_session(root, Path(relative)) as stream:
                    for line in stream:
                        entries, _ = object_entries(line)
                        if entries:
                            last = entries[-1]
            except OSError:
                result['refused'].append({'path': relative, 'reason': 'unreadable'})
                continue
            stamp = event_time(last.get('timestamp')) if last else None
            if stamp is None:
                result['left_out'].append({'path': relative, 'reason': 'no-readable-last-entry-time'})
            elif start <= stamp < end:
                result['taken'].append({'path': relative, 'reason': 'within-window'})
            else:
                result['left_out'].append({'path': relative, 'reason': 'outside-window'})
    return result
