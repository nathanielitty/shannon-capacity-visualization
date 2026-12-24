"""Reproduce the C11 products at powers 5, 6 and 7 from public factors.

The catalog now uses larger unpublished sets at powers 5 and 7.

Run from the project root with Python 3.10+. The mixed products at powers
5 and 7 apply Theorem 1 of Buys, Polak and Zuiddam (arXiv:2607.29681).
The sixth power is a union of products from Zach Sparks' certificate.
See the Data sources section of README.md for the original data and references.
"""

import argparse
import json
from itertools import product
from pathlib import Path


def mixed(blocks, base, pairs, shift):
    # The first factor consists of 145 core words and three private pairs.
    # Among the auxiliary words, only block 6 meets the left endpoints.
    core, _, _, neutral, first, sees_second, sees_first, second = blocks
    left, right = zip(*pairs)
    endpoints = set(left + right)
    rest = [v for v in base if v not in endpoints]
    words = [x + y for x in core for y in rest]
    for v in base:
        y = tuple((z + k) % 11 for z, k in zip(v, shift))
        near_left = any(all((a - b) % 11 in (0, 1, 10) for a, b in zip(y, p)) for p in left)
        words.extend(x + y for x in (first if near_left else second))
    # Use the opposite choice in the other factor to rule out cross-conflicts.
    words.extend(x + y for x in sees_first for y in right)
    words.extend(x + y for x in neutral + sees_second for y in left)
    return sorted(words)


def save(directory, words, power, size):
    if len(words) != size:
        raise ValueError(f"Expected {size} words at power {power}")
    # The 2^power cells at offsets 0 and 1 of each word must be disjoint.
    occupied = bytearray(11**power)
    for i, word in enumerate(words):
        if len(word) != power or not all(type(z) is int and 0 <= z < 11 for z in word):
            raise ValueError(f"Invalid coordinates at row {i + 1}")
        cells = [0]
        for z in word:
            cells = [11 * cell + a for cell in cells for a in (z, (z + 1) % 11)]
        for cell in cells:
            if occupied[cell]:
                raise ValueError(f"Duplicate or adjacent word at row {i + 1}")
            occupied[cell] = 1
    path = directory / f"11-{power}.txt"
    path.write_bytes("".join(" ".join(map(str, w)) + "\n" for w in words).encode("ascii"))
    print(f"{path} verified {len(words)} words")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="Project directory")
    parser.add_argument("--output", type=Path, default=Path.cwd(), help="Output directory")
    args = parser.parse_args()
    if args.output.resolve() == (args.root / "public/constructions").resolve():
        parser.error("Choose a separate output directory to preserve the larger catalog sets.")
    args.output.mkdir(parents=True, exist_ok=True)
    data = json.loads((args.root / "src/data/eleven.json").read_text())
    blocks = [list(map(tuple, block)) for block in data["blocks"]]
    square = []
    for y in range(11):
        for _ in range(3 if y % 2 == 0 and y != 10 else 2):
            square.append((2 * len(square) % 11, y))
    pairs = [((0, 8), (0, 9)), ((10, 10), (0, 0))]
    save(args.output, mixed(blocks, square, pairs, (1, 10)), 5, 4002)
    sixth = [x + y for a, b in data["sixth"] for x, y in product(blocks[a], blocks[b])]
    save(args.output, sixth, 6, 21913)
    lines = (args.root / "public/constructions/11-4.txt").read_text().splitlines()
    fourth = [tuple(map(int, line.split())) for line in lines]
    prefixes = [(0, 5, 6), (0, 6, 4), (9, 5, 5), (9, 6, 3)]
    pairs = [(p + (8,), p + (7,)) for p in prefixes]
    save(args.output, mixed(blocks, fourth, pairs, (0, 0, 0, 1)), 7, 113380)


if __name__ == "__main__":
    main()
