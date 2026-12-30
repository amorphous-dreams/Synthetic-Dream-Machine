#!/usr/bin/env python3
"""Build a private, local-only MemPalace comparator from a 90-day Claude window.

Each changed snapshot gets a new generation; the current pointer changes only
when mining succeeds. Old generations remain available for recovery. The
receipt contains paths and counts, never conversation text.
"""
from __future__ import annotations

import argparse
import fcntl
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import uuid
from datetime import date
from pathlib import Path

import house_root
from comparator_window import open_session, select_window

MARKER = '.lararium-comparator'


def overlaps(a: Path, b: Path) -> bool:
    return a == b or a.is_relative_to(b) or b.is_relative_to(a)


def prepare_root(scratch: Path, source: Path) -> Path:
    scratch = scratch.expanduser().resolve()
    source = source.expanduser().resolve()
    sensoriums = Path(house_root.sensoriums_home()).expanduser().resolve()
    repository = Path(__file__).resolve().parents[3]
    if any(overlaps(scratch, p) for p in (source, sensoriums, repository)):
        raise ValueError('scratch root overlaps source, house sensoriums, or checkout')
    if scratch.exists() and not scratch.is_dir():
        raise ValueError('scratch root must be a directory')
    scratch.mkdir(mode=0o700, parents=True, exist_ok=True)
    marker = scratch / MARKER
    if not marker.exists():
        if any(scratch.iterdir()):
            raise ValueError('scratch root must be empty or already owned by this comparator')
        marker.write_text('lararium comparator v1\n', encoding='utf-8')
        marker.chmod(0o600)
    if marker.is_symlink() or marker.read_text(encoding='utf-8') != 'lararium comparator v1\n':
        raise ValueError('invalid scratch ownership marker')
    os.chmod(scratch, 0o700)
    return scratch


def copy_snapshot(source: Path, generation: Path, selected: list[dict[str, str]]) -> dict[str, str]:
    intake = generation / 'intake'
    intake.mkdir(mode=0o700)
    hashes = {}
    for item in selected:
        relative = Path(item['path'])
        destination = intake / relative
        destination.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        digest = hashlib.sha256()
        # Never follow a symlink substituted after selection.
        with open_session(source, relative) as src, destination.open('xb') as dst:
            while True:
                block = src.read(1024 * 1024)
                if not block:
                    break
                dst.write(block)
                digest.update(block)
        destination.chmod(0o600)
        hashes[item['path']] = digest.hexdigest()
    return hashes


def mine(generation: Path, executable: str, expected_files: int) -> tuple[int, int]:
    """Call upstream directly, keeping its potentially sensitive output off logs."""
    config = generation / 'config'
    config.mkdir(mode=0o700)
    metrics = generation / '.peak-rss-kib'
    # Explicit local backend/model and fresh config prevent inherited remote
    # endpoints or an existing user's MemPalace config from receiving text.
    env = {key: os.environ[key] for key in ('PATH', 'HOME', 'LANG', 'LC_ALL', 'HF_HOME', 'HF_HUB_CACHE', 'TRANSFORMERS_CACHE') if key in os.environ}
    env.update({'MEMPALACE_CONFIG_DIR': str(config), 'MEMPALACE_EMBEDDING_MODEL': 'minilm',
                'MEMPALACE_BACKEND': 'chroma', 'HF_HUB_OFFLINE': '1', 'TRANSFORMERS_OFFLINE': '1',
                'DO_NOT_TRACK': '1', 'ANONYMIZED_TELEMETRY': 'False'})
    command = ['/usr/bin/time', '-f', '%M', '-o', str(metrics), executable,
               '--palace', str(generation / 'palace'), 'mine', str(generation / 'intake'),
               '--mode', 'convos', '--include-subagents', '--direct', '--backend', 'chroma']
    count = None
    files = None
    with subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env) as process:
        assert process.stdout is not None
        for line in process.stdout:
            match = re.fullmatch(rb'\s*Drawers filed:\s*(\d+)\s*', line)
            if match:
                count = int(match.group(1))
            files_match = re.fullmatch(rb'\s*Files:\s*(\d+)\s*', line)
            if files_match:
                files = int(files_match.group(1))
        status = process.wait()
    try:
        peak = int(metrics.read_text(encoding='ascii').strip())
    except (OSError, ValueError):
        peak = 0
    metrics.unlink(missing_ok=True)
    if status or count is None or peak <= 0 or files != expected_files:
        raise RuntimeError('MemPalace failed or did not scan every selected file')
    return count, peak


def write_json(path: Path, value: dict) -> None:
    fd, tmp = tempfile.mkstemp(prefix='.receipt-', dir=path.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as out:
            json.dump(value, out, indent=2)
            out.write('\n')
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def pour(source: Path, scratch: Path, end_date: date, executable: str = 'mempalace') -> dict:
    source = source.expanduser().resolve()
    scratch = prepare_root(scratch, source)
    with (scratch / '.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        selection = select_window(source, end_date)
        generations = scratch / 'generations'
        generations.mkdir(mode=0o700, exist_ok=True)
        generation = generations / uuid.uuid4().hex
        generation.mkdir(mode=0o700)
        hashes = copy_snapshot(source, generation, selection['taken'])
        copied = select_window(generation / 'intake', end_date)
        if {x['path'] for x in copied['taken']} != set(hashes):
            raise RuntimeError('source changed during selection; retry with rested files')
        current = scratch / 'current'
        previous = None
        if current.is_symlink():
            resolved = current.resolve()
            if not resolved.is_relative_to(generations.resolve()):
                raise ValueError('current pointer escapes comparator generations')
            previous = json.loads((resolved / 'state.json').read_text(encoding='utf-8'))
        elif current.exists():
            raise ValueError('current must be a comparator pointer')
        same = previous is not None and previous['hashes'] == hashes
        if same:
            # This temporary intake contains the same bytes as the current one.
            shutil.rmtree(generation)
            drawers, peak = 0, 0
            active = current.resolve()
        else:
            drawers, peak = mine(generation, executable, len(hashes))
            write_json(generation / 'state.json', {'hashes': hashes, 'source': str(source)})
            link = scratch / ('.current-' + uuid.uuid4().hex)
            link.symlink_to(generation.relative_to(scratch), target_is_directory=True)
            os.replace(link, current)
            active = generation
        receipt = {'end_date': end_date.isoformat(), 'window': '90 UTC calendar days inclusive',
                   'source': str(source), **selection, 'drawers_made': drawers,
                   'peak_rss_kib': peak, 'rebuilt': not same, 'palace': str(active / 'palace')}
        write_json(scratch / 'receipt.json', receipt)
        return receipt


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sessions', required=True, type=Path)
    parser.add_argument('--end-date', required=True, type=date.fromisoformat)
    parser.add_argument('--scratch-root', required=True, type=Path)
    parser.add_argument('--mempalace', default='mempalace', help='installed MemPalace executable')
    args = parser.parse_args()
    try:
        result = pour(args.sessions, args.scratch_root, args.end_date, args.mempalace)
    except (ValueError, OSError, RuntimeError, house_root.HouseRootUnnamed) as exc:
        parser.exit(1, f'comparator refused: {type(exc).__name__}\n')
    print(json.dumps({'receipt': str(args.scratch_root / 'receipt.json'),
                      'drawers_made': result['drawers_made'], 'peak_rss_kib': result['peak_rss_kib']}))


if __name__ == '__main__':
    main()
