"""Rebuild the one-line bookmarks from their sources (comments stripped; no % allowed in the code).
Usage (from the repo root): python3 -I tools/bookmarklet/build.py"""
import os, re
here = os.path.dirname(os.path.abspath(__file__))
for name in ("copy-for-echo-stoplight", "copy-for-echo-stoplight-iscv"):
    src = open(os.path.join(here, name + ".js")).read()
    lines = []
    for l in src.split("\n"):
        s = l.strip()
        if not s or s.startswith("//"): continue
        s = re.sub(r"\s+//\s[^'\"`]*$", "", s)
        lines.append(s)
    code = " ".join(lines)
    assert "%" not in code, name + ": % in the code would break the bookmark"
    open(os.path.join(here, name + ".bookmark.txt"), "w").write("javascript:" + code)
    print(name, len(code) + 11, "characters")
