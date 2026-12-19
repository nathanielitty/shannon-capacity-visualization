# Shannon Atlas

Three uses of a noisy seven-symbol channel can carry 33 distinguishable messages. Choosing three safe symbols independently each time gives only 27. Where do the extra six fit?

Shannon Atlas lets you rotate the graph, inspect the 33 words and try moving them. It includes 29 independent sets in strong powers of odd cycles, from the five-cycle to a [134,753-word construction in the tenth power of the seven-cycle](https://arxiv.org/abs/2607.21517).

![The seven-cycle cubed with the 33 independent vertices highlighted in orange](docs/explorer.png)

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The app runs in the browser. It needs no server-side solver or API key. Coordinates and solver files you import stay in the current tab. Download edits before switching graphs or refreshing.

## Three things to try

1. **Inspect a conflict.** In Explorer, click a blue vertex to see which orange words block it. Remove one orange word and try to put another in its place. Switch to Grid to compare layers. With the canvas focused, use the arrow keys to rotate, + and − to zoom, Enter to select the first vertex, and [ and ] to step through vertices.
2. **Compare positions in a long word.** In Constructions, open the 134,753-word example. Under **View vertices → Pair counts**, choose two positions. Select a cell to list matching words, then a word to locate it in the graph. For higher powers, the graph shows one slice at a time. Counts and bounds use the entire set.
3. **Prove a maximum.** In SAT Lab, choose cycle length 5 and power 2. Leave the pins off. Target 5 gives a witness. Target 6 gives an UNSAT proof. Save either result as JSON and use **Load result** to check it again. A proof with pins only rules out extensions that keep those vertices.

## Bring a construction

Choose **Import construction**, set the cycle length and power, then paste one vertex per line or choose a text file. For the five-cycle squared, try this set.

```text
0 0
2 1
4 2
1 3
3 4
```

The checker rejects duplicates, out-of-range coordinates and adjacent pairs. A valid set of size $m$ in power $d$ gives the lower bound $m^{1/d}$ on Shannon capacity. **Verified** means the set is independent. The [mathematical notes](docs/mathematics.md) explain why proving optimality takes another argument.

## SAT and proof formats

The DIMACS export numbers vertices from 1 in lexicographic order. For a tuple $(a_1,\ldots,a_d)$, the variable is $1+\sum_i a_i n^{d-i}$. Each edge contributes a clause $\neg x_i\lor\neg x_j$. Unit clauses fix pins. A sequential counter requires at least $k$ selected vertices. Export is limited to 1,200,000 clauses.

Load a DIMACS solver model using lines starting with `v`. SAT Lab checks the selected vertices against the graph, target and pins. The general construction importer checks independence without a target. Both ignore auxiliary assignments when extracting vertices. Plain coordinate and model imports are limited to 8 MiB and 150,000 selected vertices, or 10,000 when the graph has over 300 million vertices.

The local solver first checks available witnesses. For graphs of up to 512 vertices it can also run a bounded search. A timeout or an exhausted budget is **Undecided**. The built-in UNSAT certificates use adjacent-slice bounds, conflicting pins, or a search tree with clique covers. These are graph-specific JSON certificates. The [checker](src/sat/proof.ts) replays them independently of the [search](src/sat/solve.ts). The app does not check DRAT or LRAT files.

## Development

React and TypeScript manage the interface. The [renderer](src/scene) projects a three-dimensional embedding onto Canvas. Graph edges come from modular adjacency, independently of screen positions. Web Workers handle large construction checks, witness parsing and local SAT searches.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium --only-shell
npm run e2e
```

The tests check every catalog witness, compare the encoding with exhaustive assignments on a small graph, reject corrupted proofs and exercise the production build in Chromium. To add a construction, register it in [the catalog](src/data/catalog.ts), add coordinates under [public/constructions](public/constructions) and document the source and reuse terms in [credits.txt](public/constructions/credits.txt).

The production build is a static site in `dist/`. The checks workflow runs on pushes and pull requests. Publishing is a separate manual workflow that requires GitHub Pages configured for GitHub Actions.

## Research and data

The catalog includes constructions from Nathaniel Itty, Christopher D. Rosin, Chase Carstensen and Daniel Reichman, [Improved lower bounds for the Shannon capacity of odd cycles](https://arxiv.org/abs/2607.21517). The 33- and 108-word examples use [Artem Oktiabrev’s data](https://doi.org/10.5281/zenodo.22979509) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [data credits](public/constructions/credits.txt) for the full provenance and format changes. The bounds chart compares this collection. It does not track live records.
