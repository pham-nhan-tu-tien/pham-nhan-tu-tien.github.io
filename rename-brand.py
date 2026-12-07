"""Normalize the Vietnamese product name in the public web build."""
from pathlib import Path
import json
import re
import sys

root=Path(sys.argv[1]).resolve()
old=re.compile(r"Vạn[ \t]+kiếp[ \t]+tu[ \t]+tiên", re.IGNORECASE)
title="Phàm Nhân Tu Tiên"
exts={".html",".js",".mjs",".json",".yaml",".yml",".md",".txt",".webmanifest",".svg",".css"}
total=0
# Old landing checkbox script is unused; portrait pack paths are intentionally unchanged.
(root/"pham-nhan-visual-options.js").unlink(missing_ok=True)
portrait_title = re.compile(r"(?:Vạn Kiếp[ \t]+)?Họa[ \t]+Đồ[ \t]+Giám", re.IGNORECASE)
for p in root.rglob("*"):
    if not p.is_file() or p.suffix.lower() not in exts: continue
    s=p.read_text(encoding="utf-8")
    a=s
    if p.name=="ung-ho-thanh-bien.html":
        s=re.sub(r"Khoản này không gửi cho tác giả "+old.pattern+r"\.", "Khoản này gửi trực tiếp cho Thanh Biên.", s, flags=re.IGNORECASE)
    s,n=old.subn(title,s)
    s=portrait_title.sub("tranh chân dung nhân vật",s)
    if p.suffix==".webmanifest":
        s=re.sub(r'("short_name"\s*:\s*")Vạn Kiếp(")',r'\1Phàm Nhân\2',s)
    if p.name.startswith(("content-zh-","content-en-")):
        locale_title="凡人修仙" if p.name.startswith("content-zh-") else title
        s=re.sub(r'("Phàm Nhân Tu Tiên"\s*:\s*)"[^"]*"',lambda m:m[1]+json.dumps(locale_title,ensure_ascii=False),s)
    if a!=s: p.write_text(s,encoding="utf-8")
    total+=n
    assert old.search(s) is None, str(p)
print(f"Updated {total} product-name references")
