"""Reproduce the earlier C7 products at powers 7, 8 and 9 from public factors.

The catalog now uses larger unpublished sets at all three powers.

Run from the project root with Python 3.10 or later. By default the files
are written to the current directory. Use --output to choose another one.

The first factor uses the 367-word set, eight pairs and auxiliary set X
of Itty, Rosin, Carstensen and Reichman, section 3.1 (arXiv:2607.21517).
The second factors are the site's public C7 square, cube and fourth power.
The selected pairs and shifts below are direct instantiations of the valid
tuple product of Buys, Polak and Zuiddam (arXiv:2607.29681, Theorem 1).
The authors of those papers did not claim the three sizes derived here.
"""

import argparse
import json
from itertools import product
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify(code, length, size):
    """Intersect bitsets of earlier words at cyclic distance <=1 on each axis."""
    require(len(code) == size, f"Expected {size} words in dimension {length}")
    near = [[0] * 7 for _ in range(length)]
    for i, word in enumerate(code):
        require(len(word) == length, f"Incorrect length on row {i + 1}")
        bit = 1 << i
        matches = bit - 1
        for table, digit in zip(near, word):
            require(type(digit) is int and 0 <= digit < 7, f"Bad symbol on row {i + 1}")
            matches &= table[digit]
            for y in ((digit - 1) % 7, digit, (digit + 1) % 7):
                table[y] |= bit
        require(not matches, f"Duplicate or adjacent words on rows {matches.bit_length()} and {i + 1}")


def closed(words):
    return {
        point
        for word in words
        for point in product(*[((x - 1) % 7, x, (x + 1) % 7) for x in word])
    }


def factor(code, length, size, pairs, auxiliary):
    """Check the valid tuple hypotheses and label which side X meets."""
    verify(code, length, size)
    verify(auxiliary, length, size)
    left, right = zip(*pairs)
    verify(left, length, len(pairs))
    verify(right, length, len(pairs))
    core = set(code)
    origins = set()
    for pair in pairs:
        source = set(pair) & core
        require(len(source) == 1 and not source & origins, "Expected a distinct origin for each pair")
        for endpoint in pair:
            require(closed([endpoint]) & core == source, "Endpoint is not private")
        origins.update(source)
    touches_left = set(auxiliary) & closed(left)
    require(not touches_left & closed(right), "An auxiliary word sees both sides")
    return sorted(core - origins), pairs, auxiliary, touches_left


def five(code):
    pairs = [
        ((1, 3, 4, 4, 6), (2, 3, 5, 4, 6)),
        ((3, 4, 0, 3, 5), (2, 4, 6, 3, 5)),
        ((5, 3, 1, 3, 4), (5, 3, 2, 3, 5)),
        ((4, 4, 6, 1, 6), (5, 4, 6, 0, 6)),
        ((6, 0, 6, 4, 5), (6, 1, 6, 5, 5)),
        ((0, 3, 5, 6, 5), (6, 3, 5, 0, 5)),
        ((6, 4, 3, 4, 0), (6, 4, 2, 4, 6)),
        ((6, 4, 5, 3, 2), (6, 5, 5, 3, 1)),
    ]
    pairs = [p if j in {0, 5, 6} else p[::-1] for j, p in enumerate(pairs)]
    aux = [((2 - b) % 7, d, a, (2 - c) % 7, e) for a, b, c, d, e in code]
    aux[aux.index((2, 4, 6, 3, 5))] = (1, 5, 6, 3, 5)
    return factor(code, 5, 367, pairs, aux)


def combine(first, second):
    core_a, pairs_a, aux_a, left_a = first
    core_b, pairs_b, aux_b, left_b = second
    # For a conflict across the two added families, the first chosen
    # endpoint would have to see x and the second would have to see y.
    # The two opposite choices below rule this out.
    out = [a + b for a in core_a for b in core_b]
    out += [pair[0 if y in left_b else 1] + y for pair in pairs_a for y in aux_b]
    out += [x + pair[1 if x in left_a else 0] for pair in pairs_b for x in aux_a]
    return sorted(out)


def read(path):
    return [tuple(map(int, line.split())) for line in path.read_text().splitlines()]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="Project directory")
    parser.add_argument("--output", type=Path, default=Path.cwd(), help="Output directory")
    args = parser.parse_args()
    if args.output.resolve() == (args.root / "public/constructions").resolve():
        parser.error("Choose a separate output directory to preserve the larger catalog sets.")
    args.output.mkdir(parents=True, exist_ok=True)
    public = args.root / "public/constructions"
    base = five(read(public / "7-5.txt"))
    square = [(0, 0), (2, 0), (4, 1), (6, 2), (1, 2), (3, 3), (5, 4), (0, 4), (2, 5), (4, 6)]
    cube = [tuple(row) for row in json.loads((args.root / "src/data/cube.json").read_text())]
    smaller = [
        (square, 10, [((6, 6), (0, 0)), ((0, 4), (0, 5))], (1, 6)),
        (cube, 33, [((4, 3, 2), (4, 3, 1)), ((5, 5, 2), (5, 5, 1))], (0, 0, 1)),
        (read(public / "7-4.txt"), 108,
         [((6, 6, 4, 0), (6, 6, 5, 0)), ((2, 5, 6, 6), (2, 5, 0, 6))], (0, 0, 6, 0)),
    ]
    for code, size, pairs, shift in smaller:
        d = len(shift)
        aux = [tuple((x + y) % 7 for x, y in zip(word, shift)) for word in code]
        words = combine(base, factor(code, d, size, pairs, aux))
        verify(words, 5 + d, 367 * size + 8 * len(pairs))
        path = args.output / f"7-{5 + d}.txt"
        path.write_bytes("".join(" ".join(map(str, w)) + "\n" for w in words).encode("ascii"))
        print(f"{path} verified {len(words)} words")


if __name__ == "__main__":
    main()
