# Shannon capacity of odd cycles

Look up an independent set for every odd cycle from $C_5$ through $C_{15}$ at powers 1 through 10. The site compares the constructions in this collection and their products. Newer results may exist, and references may be incomplete. Check the linked sources before citing a bound.

![Independent sets lookup for the third strong power of the seven-cycle](docs/lookup.png)

## Finding a set

- Choose **Cycle length** and **Strong power**, or use **All lower bounds** to pick a table entry. The preview highlights codewords on a coordinate grid. Above power three it fixes the remaining coordinates to a single slice.
- **View** opens the actual codewords. TXT files contain one word per line. Above 150,000 words, the viewer reads one page at a time and a self-contained Python download prints the complete set. Redirect output to a file on a disk with enough free space.
- **Shannon capacity** compares the best rates in this collection. Select the lower bound or codeword count to open the set that gives it.
- **Explorer** keeps the graph, numbered table, packing, cube and pair counts. Its Polak and Schrijver shortcuts open the 367-word fifth power and the 3,670-word seventh-power product. Explorer draws the graph alone for sets above 150,000 words.

## Graph files

The dense adjacency matrix is a headerless CSV for graphs up to 2,500 vertices. Rows and columns use lexicographic order on zero-based tuples, with the last coordinate varying fastest. The diagonal is zero. The [Python 3 generator](public/odd_cycle.py) uses only the standard library and also works outside the lookup range.

```sh
python3 public/odd_cycle.py 7 3 > edges.csv
python3 public/odd_cycle.py 7 3 --vertices > vertices.csv
python3 public/odd_cycle.py 7 3 --matrix > matrix.csv
```

Each undirected edge appears once. Vertex IDs start at zero. For large powers, query individual words with `neighbors(n, word)`. A full matrix takes about $2n^{2d}$ bytes even when very few entries are nonzero.

## Run locally

Use Node.js 22.12 or newer and npm. Tests also use Python 3.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The app runs in the browser. It needs no server-side solver or API key. Checks run locally. Opening a public GitHub issue draft shares the included coordinates or file link with GitHub. Download edits before switching graphs or refreshing.

## Three things to try in Explorer

1. **Follow a square across a boundary.** Open the five-cycle at power two. In Graph, select 34. The four cells labeled 5 light up in two pieces, one at the top and one at the bottom. The graph and numbering follow [Mathew and Östergård, Figure 1](https://arxiv.org/pdf/1504.01472#page=3). Use the arrow keys to follow coordinates across either boundary and Enter to inspect a vertex.
2. **Find a conflict in another layer.** In the seven-cycle at power three, select layer 0. Try vertex 50. The graph shows no selected neighbor in this layer, but the inspector finds three elsewhere. Switch to Packing to see the box from (5, 6, 6) wrap into plane 0. Switch to Cube to see all 33 words together.
3. **Prove a maximum.** From Explorer, open Verify and choose cycle length 5 and power 2. Leave the pins off. Target 5 gives a witness. Target 6 gives an UNSAT proof. Save either result as JSON and use **Load result** to check it again. A proof with pins only rules out extensions that keep those vertices.

## Choosing a view

Graph opens first for every power from two onward. At power two, each numbered square corresponds to a highlighted vertex. At higher powers the graph shows one layer at a time, starting with a layer that contains the most words. The layer table groups the pairs $(x_1,x_2)$ by $x_3$. Above power three, choose the remaining coordinates directly or step through occupied cubes with the arrows.

Table and Packing show the same cross section. Table gives each box a number that repeats in four cells, even across opposite edges. Above power two, bold red numbers mark boxes that start in this section. Italic numbers mark boxes that extend into it. Numbers restart in each section. Select a number and switch to Graph to find the word at its origin. The [mathematical notes](docs/mathematics.md) explain why overlapping boxes detect conflicts.

The inspector checks a word against the entire set. Within the visible cube, an underline in the layer table marks a conflicting pair. Use the arrow keys to move across Graph, Table, Packing and Pair counts. Each wraps at the edges.

In Pair counts, pick two positions in the 134,753-word example. Select a cell to list matching words, then choose a word to locate it on the graph. Counts cover the whole set and omit the other coordinates. The bottom-left cell has both coordinates equal to zero.

Cube shows three varying coordinates. You can drag to rotate or use the arrow keys, + and − to zoom, and [ and ] to step through the vertices.

## Check a set or suggest an update

Choose **Check a set**, set the cycle length and power, then paste one vertex per line or choose a text file. For the five-cycle squared, try this set.

```text
0 0
2 1
4 2
1 3
3 4
```

The checker rejects duplicates, out-of-range coordinates and adjacent pairs. A valid set of size $m$ in power $d$ gives the lower bound $m^{1/d}$ on Shannon capacity. **Verified** means the set is independent. The [mathematical notes](docs/mathematics.md) explain why proving optimality takes another argument.

Choose **Suggest an update** to report corrections or propose a higher bound. The browser offers a lower-bound draft only if the set is independent and exceeds the listed size. Small sets go into the draft directly. For larger ones, include a public link to all coordinates. Sets over the browser limits use the [large set issue form](.github/ISSUE_TEMPLATE/large-set.yml) for manual review. The form becomes available on GitHub once it reaches the default branch.

Maintainers should accept a new bound only after obtaining the full set, checking the claimed size, verifying independence and confirming its provenance. The website never publishes submissions automatically.

## SAT and proof formats

The DIMACS export numbers vertices from 1 in lexicographic order. For a tuple $(a_1,\ldots,a_d)$, the variable is $1+\sum_i a_i n^{d-i}$. Each edge contributes a clause $\neg x_i\lor\neg x_j$. Unit clauses fix pins. A sequential counter requires at least $k$ selected vertices. Export is limited to 1,200,000 clauses.

Load a DIMACS solver model using lines starting with `v`. Verify checks the selected vertices against the graph, target and pins. The general construction importer checks independence without a target. Both ignore auxiliary assignments when extracting vertices. Plain coordinate and model imports are limited to 8 MiB and 150,000 selected vertices, or 10,000 when the graph has over 300 million vertices.

Saved JSON witnesses and proofs have a 12 MiB file limit. The vertex limits also apply to JSON witnesses and pins. A saved file includes the graph, target and pins, so opening it restores the problem it certifies.

The solver checks available witnesses and simple bounds before searching. It can settle a problem from the pins alone even on large graphs. Branching is limited to 512 vertices and 20,000 nodes. The same limits apply when replaying search trees. An exhausted search budget gives **Undecided**. The built-in UNSAT certificates use adjacent-slice bounds, conflicting pins, or a search tree with clique covers. These are graph-specific JSON certificates. The [checker](src/sat/proof.ts) replays them independently of the [search](src/sat/solve.ts). The app does not check DRAT or LRAT files.

## Development

React and TypeScript manage the interface. The [graph and packing views](src/scene) use SVG and keyboard-accessible HTML controls. Canvas handles the interactive three-dimensional views. Graph edges come from modular adjacency, independently of screen positions. Web Workers handle catalog loading, witness checks, SAT searches and DIMACS generation. Cancelling a task terminates its worker.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium --only-shell
npm run e2e
```

The tests check every catalog witness, compare the encoding with exhaustive assignments on a small graph, reject corrupted proofs and exercise the production build in Chromium. To add a construction, register it in [the catalog](src/data/catalog.ts), add coordinates under [public/constructions](public/constructions) and document the source and reuse terms in [credits.txt](public/constructions/credits.txt).

## Deployment

For Cloudflare Pages, build the `main` branch with `npm run build` and publish `dist/`. Include `_headers` and the hidden `.well-known/` directory. GitHub Checks runs on pushes and pull requests. The separate GitHub Pages workflow only runs manually.

The [Cloudflare headers](public/_headers) allow the inline theme script in [index.html](index.html) by its SHA-256 hash. Update the hash if the script changes, including whitespace. The browser tests run with the same policy.

After deployment, check that `/robots.txt` and `/.well-known/security.txt` return plain text. Confirm the [private reporting link](SECURITY.md) works before renewing the [security contact](public/.well-known/security.txt) each year.

## Research and data

The catalog includes constructions from Nathaniel Itty, Christopher D. Rosin, Chase Carstensen and Daniel Reichman, [Improved lower bounds for the Shannon capacity of odd cycles](https://arxiv.org/abs/2607.21517). The 33- and 108-word examples use [Artem Oktiabrev’s data](https://doi.org/10.5281/zenodo.22979509) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [data credits](public/constructions/credits.txt) for the full provenance and format changes. The [mathematical notes](docs/mathematics.md) explain how to verify the compressed eighth-power construction for the 15-cycle.
