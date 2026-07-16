#!/usr/bin/env python3
"""Build the compact cumulative vocabulary-level index used by the extension."""

from __future__ import annotations

import argparse
import csv
import json
import re
from pathlib import Path

import pdfplumber


WORD_RE = re.compile(r"^[A-Za-z][A-Za-z-]*\*{0,2}$")
EXAM_RANKS = {"zk": 1, "gk": 3, "cet4": 4, "cet6": 5, "ky": 6}


def normalize_word(value: str) -> str | None:
    word = value.rstrip("*").lower()
    if not re.fullmatch(r"[a-z][a-z-]*", word):
        return None
    return word


def add_rank(levels: dict[str, int], word: str | None, rank: int) -> None:
    if word:
        levels[word] = min(levels.get(word, rank), rank)


def extract_curriculum_levels(pdf_path: Path, levels: dict[str, int]) -> None:
    with pdfplumber.open(pdf_path) as pdf:
        for page_number in range(128, 184):
            words = pdf.pages[page_number].extract_words()
            country_heading = next(
                (item["top"] for item in words if "主要国家" in item["text"]),
                float("inf"),
            )
            for item in words:
                text = item["text"]
                x0 = item["x0"]
                top = item["top"]
                if top >= country_heading or not WORD_RE.fullmatch(text):
                    continue
                if not (80 <= x0 <= 102 or 265 <= x0 <= 287):
                    continue

                same_column = (
                    row for row in words
                    if abs(row["top"] - top) < 1
                    and ((x0 < 220 and row["x0"] < 220) or (x0 >= 220 and row["x0"] >= 220))
                )
                stars = max((row["text"].count("*") for row in same_column), default=0)
                add_rank(levels, normalize_word(text), min(stars + 1, 3))


def extract_exam_levels(csv_path: Path, levels: dict[str, int]) -> None:
    with csv_path.open(encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            tags = set((row.get("tag") or "").lower().split())
            ranks = [rank for tag, rank in EXAM_RANKS.items() if tag in tags]
            if ranks:
                add_rank(levels, normalize_word(row["word"]), min(ranks))


def add_common_words(path: Path, levels: dict[str, int]) -> None:
    for value in json.loads(path.read_text(encoding="utf-8")):
        add_rank(levels, normalize_word(value), 7)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--curriculum-pdf", required=True, type=Path)
    parser.add_argument("--ecdict-csv", required=True, type=Path)
    parser.add_argument("--common-words", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()

    levels: dict[str, int] = {}
    extract_curriculum_levels(args.curriculum_pdf, levels)
    extract_exam_levels(args.ecdict_csv, levels)
    add_common_words(args.common_words, levels)

    ordered = dict(sorted(levels.items()))
    args.output.write_text(
        json.dumps(ordered, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    counts = {rank: sum(value == rank for value in ordered.values()) for rank in range(1, 8)}
    print(f"Wrote {len(ordered)} words to {args.output}: {counts}")


if __name__ == "__main__":
    main()
