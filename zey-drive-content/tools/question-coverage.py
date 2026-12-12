#!/usr/bin/env python3
"""
Question coverage against the per-section fact checklists.

Every book section that gets questions has a checklist in facts/<section>.md:

    ---
    section: "1.2.1"
    ---
    # 1.2.1 ... : facts to test
    - F01: Motorcycles: 30 km/h in town, 60 km/h outside town.
    - F02 [CONFIRM]: ... (no question until the user confirms it; say why)
    - F03 [SKIP]: ... (not testable; say why)

Every question names the fact(s) it tests in sourceRef:

    sourceRef: "fact:1.2.1-F01"            # one fact
    sourceRef: "fact:1.2.1-F01 fact:1.2.1-F04"   # several

This script reports, per section: testable facts, facts covered by at least
one question, uncovered facts, and errors:
  - a question that points at a fact that does not exist,
  - a question that points at a [CONFIRM] or [SKIP] fact,
  - a question with no fact reference (warning).

Usage (from zey-drive-content/):
    python tools/question-coverage.py                 # all sections with facts
    python tools/question-coverage.py --prefix 1.     # chapter 1 only
    python tools/question-coverage.py --strict        # exit 1 on any gap/error
    python tools/question-coverage.py --list          # also list uncovered facts

Only the standard library is used (no PyYAML): question files are read line by
line for `- code:`, `sections:`, `sourceRef:` and `status:`; the importer
validates the full YAML structure.
"""
import argparse
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FACT_LINE = re.compile(r"^\s*-\s*(F\d{2,3})\s*(?:\[(CONFIRM|SKIP)\])?\s*:\s*(.*)$")
SECTION_FM = re.compile(r'^section:\s*"([^"]+)"\s*$', re.M)
FACT_REF = re.compile(r"fact:(\d+(?:\.\d+)*)-(F\d{2,3})")


def sort_key(num):
    return [int(x) for x in num.split(".")]


def load_facts():
    facts = {}  # section -> {fid: (flag, text)}
    problems = []
    for path in glob.glob(os.path.join(ROOT, "facts", "*.md")):
        txt = open(path, encoding="utf-8").read()
        m = SECTION_FM.search(txt)
        name = os.path.basename(path)[:-3]
        if not m:
            problems.append(f"ERROR facts/{name}.md :: missing front matter section: \"{name}\"")
            continue
        sec = m.group(1)
        if sec != name:
            problems.append(f"ERROR facts/{name}.md :: front matter section \"{sec}\" does not match the file name")
        entries = {}
        for line in txt.splitlines():
            fm = FACT_LINE.match(line)
            if fm:
                fid, flag, text = fm.group(1), fm.group(2), fm.group(3)
                if fid in entries:
                    problems.append(f"ERROR facts/{name}.md :: duplicate fact id {fid}")
                entries[fid] = (flag, text)
        facts[sec] = entries
    return facts, problems


def load_questions():
    questions = []  # dicts: file, code, sections, refs, status
    for path in sorted(glob.glob(os.path.join(ROOT, "questions", "*.yaml"))):
        rel = "questions/" + os.path.basename(path)
        cur = None
        for line in open(path, encoding="utf-8"):
            m = re.match(r"^-\s+code:\s*(\S+)", line)
            if m:
                cur = {"file": rel, "code": m.group(1), "sections": [], "refs": [], "status": "draft"}
                questions.append(cur)
                continue
            if cur is None:
                continue
            m = re.match(r"^\s+sections:\s*\[(.*)\]", line)
            if m:
                cur["sections"] = re.findall(r'"([^"]+)"', m.group(1))
                continue
            m = re.match(r"^\s+sourceRef:\s*(.*)$", line)
            if m:
                cur["refs"] = FACT_REF.findall(m.group(1))
                continue
            m = re.match(r"^\s+status:\s*(\S+)", line)
            if m:
                cur["status"] = m.group(1)
    return questions


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    ap = argparse.ArgumentParser()
    ap.add_argument("--prefix", default="", help="only sections starting with this, e.g. 1. or 1.2")
    ap.add_argument("--strict", action="store_true", help="exit 1 when anything is uncovered or wrong")
    ap.add_argument("--list", action="store_true", help="list every uncovered fact")
    a = ap.parse_args()

    facts, problems = load_facts()
    questions = load_questions()
    covered = {}  # (sec, fid) -> count
    warnings = []
    codes = {}
    for q in questions:
        if q["code"] in codes:
            problems.append(f"ERROR {q['file']} :: {q['code']} :: duplicate code (also in {codes[q['code']]})")
        codes[q["code"]] = q["file"]
        if not q["refs"]:
            if not a.prefix or any(s.startswith(a.prefix) for s in q["sections"]):
                warnings.append(f"WARN  {q['file']} :: {q['code']} :: no fact: reference in sourceRef")
            continue
        for sec, fid in q["refs"]:
            entry = facts.get(sec, {}).get(fid)
            if entry is None:
                problems.append(f"ERROR {q['file']} :: {q['code']} :: fact:{sec}-{fid} does not exist")
                continue
            if entry[0] in ("CONFIRM", "SKIP"):
                problems.append(f"ERROR {q['file']} :: {q['code']} :: fact:{sec}-{fid} is [{entry[0]}]; no question allowed")
                continue
            covered[(sec, fid)] = covered.get((sec, fid), 0) + 1

    per_sec_q = {}
    for q in questions:
        for sec in set(s for s, _ in q["refs"]) or set(q["sections"][:1]):
            per_sec_q[sec] = per_sec_q.get(sec, 0) + 1

    secs = sorted([s for s in facts if s.startswith(a.prefix)], key=sort_key)
    tot = dict(testable=0, covered=0, confirm=0, skip=0, questions=0)
    gaps = []
    print(f"{'section':10} {'facts':>5} {'test':>5} {'cover':>5} {'conf':>5} {'qs':>5}  status")
    for sec in secs:
        ent = facts[sec]
        testable = [f for f, (flag, _) in ent.items() if flag is None]
        conf = sum(1 for _, (flag, _) in ent.items() if flag == "CONFIRM")
        skip = sum(1 for _, (flag, _) in ent.items() if flag == "SKIP")
        cov = [f for f in testable if covered.get((sec, f))]
        nq = per_sec_q.get(sec, 0)
        status = "OK" if len(cov) == len(testable) else f"MISSING {len(testable) - len(cov)}"
        print(f"{sec:10} {len(ent):5} {len(testable):5} {len(cov):5} {conf:5} {nq:5}  {status}")
        for f in testable:
            if not covered.get((sec, f)):
                gaps.append(f"  {sec}-{f}: {ent[f][1][:110]}")
        tot["testable"] += len(testable)
        tot["covered"] += len(cov)
        tot["confirm"] += conf
        tot["skip"] += skip
        tot["questions"] += nq
    print(f"TOTAL: {tot['testable']} testable facts, {tot['covered']} covered, "
          f"{tot['confirm']} waiting for confirmation, {tot['skip']} skipped; {tot['questions']} question-section links")

    if a.list and gaps:
        print("\nUncovered facts:")
        print("\n".join(gaps))
    if warnings:
        print("\n" + "\n".join(warnings))
    if problems:
        print("\n" + "\n".join(problems))
    if a.strict and (gaps or problems):
        sys.exit(1)


if __name__ == "__main__":
    main()
