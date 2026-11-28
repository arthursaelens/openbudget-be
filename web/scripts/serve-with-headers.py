#!/usr/bin/env python3
"""Serve web/out with the headers from customHttp.yml (for local CSP testing).
Usage: python3 scripts/serve-with-headers.py [port] [dir]"""
import http.server
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
OUT = sys.argv[2] if len(sys.argv) > 2 else str(ROOT / "out")

RULES = []  # [(regex, {key: value})], in file order
cur, key = None, None
for line in (ROOT / "customHttp.yml").read_text().splitlines():
    if m := re.match(r"\s*- pattern:\s*(.+)", line):
        pat = m.group(1).strip().strip("'\"")
        rx = re.escape(pat).replace(r"\*\*", ".*").replace(r"\*", "[^/]*")
        cur = (re.compile(rx.lstrip("/")), {})
        RULES.append(cur)
    elif (m := re.match(r"\s*- key:\s*(.+)", line)) and cur:
        key = m.group(1).strip()
    elif (m := re.match(r"\s*value:\s*(.+)", line)) and cur and key:
        v = m.group(1).strip()
        cur[1][key] = v[1:-1] if v[0] in "'\"" and v[-1] == v[0] else v


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=OUT, **k)

    def end_headers(self):
        path = self.path.split("?")[0].lstrip("/")
        merged = {}
        for rx, items in RULES:  # later rules override earlier ones
            if rx.fullmatch(path):
                merged.update(items)
        for k, v in merged.items():
            self.send_header(k, v)
        super().end_headers()


if __name__ == "__main__":
    print(f"Serving {OUT} on http://localhost:{PORT} ({len(RULES)} header rules)")
    http.server.ThreadingHTTPServer(("", PORT), Handler).serve_forever()
