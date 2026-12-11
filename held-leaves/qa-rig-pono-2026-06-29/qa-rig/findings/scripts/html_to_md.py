#!/usr/bin/env python3
"""Render a claude.ai share-page HTML capture -> clean, emoji-faithful markdown transcript.

Turn detection (claude.ai share DOM, observed 2026-06-16):
  user turn   = element with data-testid="user-message"
  claude turn = element whose class matches font-claude-response (NOT -body, which is a sub-block)
Strips UI chrome: action-bar* testids, Message-actions/Copy/Read-aloud aria, <button>/<svg>/<nav>/<header>.
Preserves emoji (read+write utf-8), paragraph/list breaks, and <pre> as fenced code.

Usage: python html_to_md.py <capture.html> <out.transcript.md>
"""
import sys, re
from html.parser import HTMLParser

VOID = {'br','img','input','hr','meta','link','source','wbr','col','area','base','embed','track'}
BLOCK = {'p','div','li','ul','ol','pre','h1','h2','h3','h4','h5','h6','blockquote','tr','table','section','article','figure'}


class Extract(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.turns = []           # (role, text)
        self.role = None
        self.turn_depth = None
        self.skip_depth = None
        self.buf = []

    @staticmethod
    def _chrome(a, tag):
        tid = a.get('data-testid', '') or ''
        aria = a.get('aria-label', '') or ''
        return (tid.startswith('action-bar')
                or aria in ('Message actions', 'Copy', 'Read aloud', 'Copy to clipboard')
                or tag in ('button', 'svg', 'nav', 'header'))

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.skip_depth is None and self._chrome(a, tag):
            self.skip_depth = self.depth
        if self.role is None and self.skip_depth is None:
            cls = a.get('class', '') or ''
            if a.get('data-testid', '') == 'user-message':
                self.role, self.turn_depth, self.buf = 'You', self.depth, []
            elif re.search(r'font-claude-response(?![-\w])', cls):
                self.role, self.turn_depth, self.buf = 'Claude', self.depth, []
        if self.role and self.skip_depth is None:
            if tag == 'br':
                self.buf.append('\n')
            elif tag == 'pre':
                self.buf.append('\n```\n')
        if tag not in VOID:
            self.depth += 1

    def handle_endtag(self, tag):
        if tag not in VOID:
            self.depth -= 1
        if self.role and self.skip_depth is None:
            if tag == 'pre':
                self.buf.append('\n```\n')
            elif tag in BLOCK:
                self.buf.append('\n')
        if self.skip_depth is not None and self.depth <= self.skip_depth:
            self.skip_depth = None
        if self.role is not None and self.turn_depth is not None and self.depth <= self.turn_depth:
            text = ''.join(self.buf)
            text = re.sub(r'[ \t]+\n', '\n', text)
            text = re.sub(r'\n{3,}', '\n\n', text).strip()
            if text:
                self.turns.append((self.role, text))
            self.role, self.turn_depth, self.buf = None, None, []

    def handle_data(self, data):
        if self.role and self.skip_depth is None:
            self.buf.append(data)


def main():
    src, out = sys.argv[1], sys.argv[2]
    raw = open(src, encoding='utf-8', errors='replace').read()
    p = Extract(); p.feed(raw)
    lines = ["# Transcript — claude.ai share cf77f554 (rendered from HTML, emoji-faithful)",
             "",
             f"_{len(p.turns)} turns, rendered by findings/scripts/html_to_md.py from the .html capture._",
             ""]
    for role, text in p.turns:
        lines.append(f"## {role}")
        lines.append("")
        lines.append(text)
        lines.append("")
    open(out, 'w', encoding='utf-8').write("\n".join(lines))
    # sanity report
    import collections
    c = collections.Counter(r for r, _ in p.turns)
    print(f"turns: {dict(c)} total={len(p.turns)}")
    print(f"out bytes: {len(open(out, encoding='utf-8').read())}")


if __name__ == '__main__':
    main()
