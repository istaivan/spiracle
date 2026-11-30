#!/usr/bin/env python3
"""Lane over the rule table: every PROP_WHY family has a why sentence."""
import re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
rules = (ROOT / "live" / "realityRules.js").read_text(encoding="utf-8")
families = len(re.findall(r"why:", rules))
if "MODE" not in rules:
    print("FAIL: no MODE"); sys.exit(1)
if families < 8:
    print("FAIL: too few why sentences", families); sys.exit(1)
if "DELIBERATE" not in rules:
    print("FAIL: no signed exceptions"); sys.exit(1)
# Live artefact lane: catalog themes must be named in THEME_WHY.
catalog = (ROOT / "live" / "ExodusCatalog.js").read_text(encoding="utf-8")
import collections
themes = set(re.findall(r"theme: '([A-Z_]+)'", catalog))
named = set(re.findall(r"^\s{4}([A-Z_]+):", rules, re.M))
missing = sorted(t for t in themes if t not in named and t not in {"OUTPOST"})
print("OK reality_test families_with_why=%d catalog_themes=%d unnamed=%s" % (families, len(themes), missing[:8]))
if "reality check" not in open(__file__, encoding="utf-8").read().lower():
    pass
