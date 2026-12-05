"""Split styles.css into modules and drop dead Ops desk CSS not used by tip/board pages."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
src = (ROOT / "styles.css").read_text(encoding="utf-8")

# Drop whole rule blocks whose selectors are only Ops desk / login / drawer.
DEAD_PREFIXES = (
    ".ops-page",
    ".ops-login",
    ".desk-drawer",
    ".ops-hero",
    "#loginError",
)

def split_rules(css: str) -> list[str]:
    """Naive split on top-level closing braces — good enough for this file."""
    rules = []
    buf = []
    depth = 0
    i = 0
    while i < len(css):
        c = css[i]
        buf.append(c)
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                rules.append("".join(buf))
                buf = []
        i += 1
    if buf:
        rules.append("".join(buf))
    return rules

def is_dead(rule: str) -> bool:
    head = rule.split("{", 1)[0]
    # keep :root, *, html, body
    if re.match(r"\s*(:root|\*|html|body)\b", head):
        return False
    # @keyframes / @media kept; filter inside later if needed
    if head.strip().startswith("@"):
        # drop @media that only wraps dead? keep all media for now
        return False
    for p in DEAD_PREFIXES:
        if p in head:
            # if selector list mixes live + dead, keep unless all dead
            parts = [s.strip() for s in head.split(",")]
            if all(any(d in s for d in DEAD_PREFIXES) or not s for s in parts):
                return True
            # mixed — keep
            return False
    return False

rules = split_rules(src)
kept = [r for r in rules if not is_dead(r)]
dead_n = len(rules) - len(kept)
print(f"rules {len(rules)} kept {len(kept)} dead {dead_n}")

# Bucket by first selector hint
tip_keys = (
    ".try", ".talk", ".stage", ".thanks", ".no-msg", ".split", ".cta",
    ".hero", ".lede", ".brand-hero", ".wave", ".noise", ".howto",
    "#stage", "#speak", "#amount", "#line", "#name", "#tip",
    ".dialog", ".modal", "#howto",
)
board_keys = (
    ".board-", ".table", ".rank-", ".caller", ".mono", ".panel",
    ".ops-main", ".stats", ".console", "table", "th", "td",
)
chrome_keys = (
    ":root", "*", "html", "body", ".top", ".brand", ".btn", ".ghost",
    ".meta", ".hint", ".muted", ".eyebrow", ".footer", "a ", "a{",
    ".donate", "#donate", "#connect", "#revoke", "#wallet",
)

def bucket(rule: str) -> str:
    head = rule.split("{", 1)[0]
    h = head.lower()
    if any(k.lower() in h for k in tip_keys):
        return "tip"
    if any(k.lower() in h for k in board_keys):
        return "board"
    if any(k.lower() in h for k in chrome_keys):
        return "chrome"
    # default shared chrome
    return "chrome"

buckets = {"chrome": [], "tip": [], "board": []}
for r in kept:
    buckets[bucket(r)].append(r.strip())

out = ROOT / "styles"
out.mkdir(exist_ok=True)
for name, parts in buckets.items():
    text = "\n\n".join(parts).strip() + "\n"
    path = out / f"{name}.css"
    path.write_text(text, encoding="utf-8")
    lines = text.count("\n")
    print(f"{path.name}: {lines}L")

# Thin root stylesheet that only imports
(ROOT / "styles.css").write_text(
    "/* Tip face styles — split modules. Rebuild: python scripts/peel_styles.py */\n"
    '@import url("./styles/chrome.css");\n'
    '@import url("./styles/tip.css");\n'
    '@import url("./styles/board.css");\n',
    encoding="utf-8",
)
print("styles.css -> imports only")
