#!/usr/bin/env python3
"""Generate a strong power of an odd cycle with the Python standard library.

    python odd_cycle.py 7 3 > edges.csv
    python odd_cycle.py 7 3 --matrix > adjacency.csv
    python odd_cycle.py 7 3 --vertices > vertices.csv

Vertex IDs start at zero and follow lexicographic order on the words. Output
has no header. The default lists each undirected edge once. For large powers,
use neighbors() directly, as even the edge list can be very large.
"""
import argparse
import csv
from itertools import product
from operator import index as integer
import sys


def neighbors(n, word):
    """Yield the zero-based IDs of all neighbors of a word, excluding itself."""
    n = integer(n)
    if n < 3 or n % 2 == 0:
        raise ValueError("n must be odd and at least 3")
    # product() yields tuples. Compare like with like even for list inputs.
    word = tuple(map(integer, word))
    if not word or any(x < 0 or x >= n for x in word):
        raise ValueError("expected a nonempty word with symbols from 0 through n-1")
    choices = [((x - 1) % n, x, (x + 1) % n) for x in word]
    for other in product(*choices):
        if other != word:
            index = 0
            for symbol in other:
                index = index * n + symbol
            yield index


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("n", type=int, help="odd cycle length")
    parser.add_argument("d", type=int, help="strong power")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--matrix", action="store_true", help="write the dense 0/1 matrix")
    mode.add_argument("--vertices", action="store_true", help="write the word at each ID")
    args = parser.parse_args()
    n, d = args.n, args.d
    if n < 3 or n % 2 == 0 or d < 1:
        parser.error("n must be odd and at least 3, and d must be positive")
    writer = csv.writer(sys.stdout, lineterminator="\n")
    for i, word in enumerate(product(range(n), repeat=d)):
        if args.vertices:
            writer.writerow(word)
        elif args.matrix:
            # Write bounded chunks even when a full row would exceed memory.
            adjacent = set(neighbors(n, word))
            for start in range(0, n ** d, 8192):
                stop = min(start + 8192, n ** d)
                cells = ("1" if j in adjacent else "0" for j in range(start, stop))
                sys.stdout.write(",".join(cells) + ("\n" if stop == n ** d else ","))
        else:
            writer.writerows((i, j) for j in neighbors(n, word) if i < j)


if __name__ == "__main__":
    main()
