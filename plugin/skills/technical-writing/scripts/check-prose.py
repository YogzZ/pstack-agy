#!/usr/bin/env python3
"""Mechanical checks for English and Simplified Technical Chinese prose.

Usage: check-prose.py [--lang auto|en|zh] FILE... (use - for stdin)

Exit codes:
  0  no hard hits (soft hits may remain)
  1  at least one hard hit
  2  invalid arguments or unreadable input
"""

import re
import sys

I = re.IGNORECASE
C = r"[\u4e00-\u9fff]"

ZH_WORDS = [
    (
        "zh-vague",
        "hard",
        "vague word: give a number, name, or condition",
        r"适当|有关的|一定程度上|较为|基本上|若干|显著|大幅|明显",
        0,
    ),
    (
        "zh-vague-soft",
        "soft",
        'possibly vague "相关": name which items relate',
        r"相关(?![系性])",
        0,
    ),
    (
        "zh-wrapper-verb",
        "hard",
        "wrapper verb: turn the noun back into a direct verb",
        r"进行|加以|予以|做出|实现了?对[^。；，]{1,20}的",
        0,
    ),
    (
        "zh-progressive",
        "soft",
        'progressive "正在": state facts directly when possible',
        r"正在",
        0,
    ),
    (
        "zh-requirement",
        "hard",
        "requirement word: use 应/不应/宜/不宜/可/不必",
        r"必须|务必|最好|尽量|建议",
        0,
    ),
    (
        "zh-filler",
        "soft",
        "marketing or filler phrase: state the concrete behavior",
        r"开箱即用|无缝|一劳永逸|飞跃|极致|赋能|抓手|闭环|全方位|强大的",
        0,
    ),
]

ZH_PUNCT = [
    (
        "zh-punct",
        "hard",
        "half-width punctuation next to Chinese text: use full-width punctuation",
        rf"{C}[,;:?!]|[,;:?!]{C}|{C}\(|\){C}",
        0,
    ),
    (
        "zh-spacing",
        "hard",
        "missing space between Chinese text and Latin letters or digits: insert a space",
        rf"{C}[A-Za-z0-9]|[A-Za-z0-9]{C}",
        0,
    ),
    (
        "zh-range",
        "hard",
        'use "–" or "到" for ranges instead of "~"',
        r"\d\s*[~～]\s*\d",
        0,
    ),
]

EN_WORDS = [
    (
        "en-vague",
        "hard",
        "vague word: give a number, name, or condition",
        r"\b(appropriate(ly)?|relevant|various|significant(ly)?|substantial(ly)?|"
        r"a number of|reasonabl[ey]|fairly|quite|somewhat|basically|essentially)\b",
        I,
    ),
    (
        "en-vague-soft",
        "soft",
        "possibly vague quantifier: say how many",
        r"\b(several|many|a few|some)\b",
        I,
    ),
    (
        "en-wrapper-verb",
        "hard",
        "wrapper verb: turn the noun back into the verb",
        r"\b(perform(s|ed|ing)?|carr(y|ies|ied|ying) out|conduct(s|ed|ing)?)\b|"
        r"\b(make|makes|made|give|gives|gave) (an?|the) (?!sentence\b)\w+(ion|ment|ance|ence)\b",
        I,
    ),
    (
        "en-passive",
        "soft",
        "passive voice: name the actor",
        r"\b(is|are|was|were|be|been|being)\s+(\w+ed|built|done|made|sent|written|run|set|"
        r"kept|held|found|given|taken|shown|known|seen|thrown|chosen|broken|stored)\b",
        I,
    ),
    (
        "en-progressive",
        "soft",
        "progressive form: state facts in the simple tense",
        r"\b(is|are|was|were)\s+(being\s+)?\w{3,}ing\b",
        I,
    ),
    (
        "en-requirement",
        "hard",
        "requirement word: use must / must not / should / should not / can / need not",
        r"\b(needs? to|ha(ve|s) to|make sure|ensure that|ideally|try to|"
        r"it is recommended|recommended to)\b",
        I,
    ),
    (
        "en-filler",
        "soft",
        "filler or marketing word: state the fact",
        r"\b(simply|just|easily|obviously|clearly|seamless(ly)?|leverag(e|es|ed|ing)|"
        r"utiliz(e|es|ed|ing)|out of the box|under the hood|robust|powerful|"
        r"game.?chang\w*|cutting.?edge|best.in.class|blazing(ly)?|please)\b",
        I,
    ),
    (
        "en-latin",
        "soft",
        'Latin abbreviation: write "for example", "that is", "and so on", or "through"',
        r"(?<!\w)(e\.g\.|i\.e\.|etc\.|via|vs\.?)(?!\w)",
        I,
    ),
    (
        "en-slash",
        "soft",
        '"and/or": state which option applies',
        r"\band/or\b",
        I,
    ),
]

EN_PUNCT = [
    (
        "en-punct",
        "hard",
        "full-width punctuation in English text: use ASCII punctuation",
        r"[，。；：？！（）、]",
        0,
    ),
    (
        "en-unit-space",
        "soft",
        "missing space between a number and its unit: insert a space",
        r"\b\d+(\.\d+)?(ms|s|min|h|KB|MB|GB|TB|KiB|MiB|GiB|px|Hz|kHz|GHz)\b",
        0,
    ),
    (
        "en-range",
        "hard",
        'use "–" or "to" for ranges instead of "~"',
        r"\d\s*[~～]\s*\d",
        0,
    ),
    (
        "en-emdash",
        "soft",
        "em dash: use a period or comma",
        r"—",
        0,
    ),
]

QUOTE_STYLES = {
    'straight ""': r'"',
    "curly “”": r"[“”]",
    "corner 「」": r"[「」『』]",
}
LIMITS = {"en": (25, 20), "zh": (50, 40)}  # (descriptive, procedural)


def clean(line):
    line = re.sub(r"`[^`]*`", "X", line)
    line = re.sub(r"\]\([^)]*\)", "]", line)
    return re.sub(r"https?://\S+", "X", line)


def strip_code_and_urls(line):
    line = re.sub(r"`[^`]*`", " ", line)
    line = re.sub(r"\]\([^)]*\)", "]", line)
    return re.sub(r"https?://\S+", " ", line)


def language(line, forced):
    if forced != "auto":
        return forced
    cjk = len(re.findall(C, line))
    words = len(re.findall(r"[A-Za-z]+", line))
    if cjk > 0 and cjk >= words:
        return "zh"
    if cjk == 0 and words >= 3:
        return "en"
    return None


def length(sentence, lang):
    words = len(re.findall(r"[A-Za-z0-9_.+'’-]+", sentence))
    return words + (len(re.findall(C, sentence)) if lang == "zh" else 0)


def sentences(text, lang):
    pattern = r"[。？！；]" if lang == "zh" else r"(?<=[.?!;])\s+"
    return [s.strip() for s in re.split(pattern, text) if s.strip()]


def frontmatter_end(lines):
    if not lines or lines[0].strip() != "---":
        return 0
    for idx in range(1, len(lines)):
        if lines[idx].strip() in ("---", "..."):
            return idx + 1
    return 0


def strip_html_comments(raw, in_comment):
    out = []
    pos = 0
    while pos < len(raw):
        if in_comment:
            end = raw.find("-->", pos)
            if end == -1:
                return "".join(out), True
            pos = end + 3
            in_comment = False
        else:
            start = raw.find("<!--", pos)
            if start == -1:
                out.append(raw[pos:])
                break
            out.append(raw[pos:start])
            pos = start + 4
            in_comment = True
    return "".join(out), in_comment


def check(path, text, forced):
    hits = []
    lines = text.splitlines()
    start_idx = frontmatter_end(lines)
    in_fence = False
    in_comment = False
    quote_seen = {}

    for idx in range(start_idx, len(lines)):
        n = idx + 1
        raw = lines[idx]
        if raw.lstrip().startswith(("```", "~~~")):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        raw, in_comment = strip_html_comments(raw, in_comment)
        if not raw.strip() or re.match(r"^\s*\|?\s*:?-{3,}", raw):
            continue

        line = clean(raw)
        lang = language(strip_code_and_urls(raw), forced)
        if lang is None:
            continue

        for name, pat in QUOTE_STYLES.items():
            if re.search(pat, line):
                quote_seen.setdefault(name, n)

        bare = re.sub(r'"[^"]{1,40}"|“[^”]{1,40}”|「[^」]{1,40}」', '""', line)
        words, punct = (ZH_WORDS, ZH_PUNCT) if lang == "zh" else (EN_WORDS, EN_PUNCT)

        for rule, level, msg, pat, flags in words:
            for m in re.finditer(pat, bare, flags):
                hits.append((n, rule, level, msg, m.group(0)))

        for rule, level, msg, pat, flags in punct:
            for m in re.finditer(pat, line, flags):
                hits.append((n, rule, level, msg, m.group(0)))

        if lang == "zh":
            for clause in re.split(r"[，。；：、？！,;:]", bare):
                if clause.count("的") > 2:
                    hits.append(
                        (
                            n,
                            "zh-de-chain",
                            "soft",
                            'more than two "的" in one clause: split or rephrase',
                            clause.strip()[:30],
                        )
                    )

        if line.lstrip().startswith("|"):
            continue

        is_step = re.match(r"^\s*\d+[.、)]\s", line) is not None
        desc_limit, step_limit = LIMITS[lang]
        limit = step_limit if is_step else desc_limit
        body = re.sub(r"^\s*(?:[-*+]|\d+[.、)]|#+|>)\s*", "", line)
        for s in sentences(body, lang):
            count = length(s, lang)
            if count > limit:
                rule = "step-length" if is_step else "sentence-length"
                unit = "units" if lang == "zh" else "words"
                hits.append((n, rule, "soft", f"{count} {unit} > {limit}", s[:40] + "..."))
            if lang == "en" and re.match(r"(it|there)\s+(is|are|was|were)\b", s, I):
                hits.append((n, "en-empty-subject", "soft", "empty subject: name the actor", s[:30] + "..."))

    if len(quote_seen) > 1:
        styles = ", ".join(f"{k} (from line {v})" for k, v in quote_seen.items())
        hits.append((min(quote_seen.values()), "quote-style", "hard", f"mixed quotation styles (use one style per document): {styles}", ""))

    hits.sort(key=lambda h: h[0])
    for n, rule, level, msg, snip in hits:
        suffix = f": {snip}" if snip else ""
        print(f"{path}:{n}: [{rule} {level}] {msg}{suffix}")
    return hits


def parse_args(argv):
    forced = "auto"
    paths = []
    i = 0
    while i < len(argv):
        arg = argv[i]
        if arg == "--lang":
            if i + 1 >= len(argv):
                return None, None
            forced = argv[i + 1]
            i += 2
        elif arg == "--":
            paths.extend(argv[i + 1 :])
            break
        elif arg.startswith("-") and arg != "-":
            return None, None
        else:
            paths.append(arg)
            i += 1
    if not paths or forced not in ("auto", "en", "zh"):
        return None, None
    return forced, paths


def main(argv):
    forced, paths = parse_args(argv)
    if paths is None:
        print("usage: check-prose.py [--lang auto|en|zh] FILE... (use - for stdin)", file=sys.stderr)
        return 2

    hard = 0
    soft = 0
    for path in paths:
        try:
            text = sys.stdin.read() if path == "-" else open(path, encoding="utf-8").read()
        except OSError as exc:
            print(f"check-prose.py: {path}: {exc}", file=sys.stderr)
            return 2
        for h in check(path, text, forced):
            if h[2] == "hard":
                hard += 1
            else:
                soft += 1

    print(f"-- {hard} hard, {soft} soft", file=sys.stderr)
    return 1 if hard > 0 else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
