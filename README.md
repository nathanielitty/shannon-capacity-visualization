# Shannon capacity of odd cycles

Look up an independent set for every odd cycle from $C_5$ through $C_{15}$ at powers 1 through 10. The site compares the constructions in this collection and their products. Newer results may exist, and references may be incomplete. Check the linked sources before citing a bound.

![Independent sets lookup for the seventh strong power of the seven-cycle](docs/lookup.png)

## Finding a set

- Choose **Cycle length** and **Strong power**, or use **Independence numbers** to pick a lower bound. Each number opens a set of that size. The default is the seventh power of the seven-cycle. Double rings mark members of the set. Click a vertex or press Enter on it to turn it red and inspect its coordinates and neighbors.
- **Codewords** opens a searchable list for sets of up to 150,000 words. Select a word to find it in the figure or download the set as a text file with one word per line. Above 150,000 words, the viewer reads one page at a time and a self-contained Python download prints the complete set. Redirect output to a file on a disk with enough free space.
- **Shannon capacity** links reported bounds to the constructions that give them. The last column lists the highest rate among the sets checked here at powers 1 through 10. Select a rate to open its codewords.
- **Graph** and **Table** show the same section. Use **Full screen** for a larger figure. Choose **Exit full screen**, press Escape or use the browser’s Back button to return to the same layer and selection.

**Adjacency matrix** appears for graphs with at most 2,500 vertices. It opens a preview with a headerless CSV download. Rows and columns follow lexicographic order on zero-based tuples, with the last coordinate varying fastest. The diagonal is zero.

## Run locally

Use Node.js 22.12 or newer and npm. Tests also use Python 3.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The app runs in the browser. It needs no server-side solver or API key. Checks run locally. Download edits before switching graphs or refreshing.

## Three things to try

1. **Follow a square across a boundary.** Open the five-cycle at power two. In Graph, select 34. The four cells labeled 5 light up in two pieces, one at the top and one at the bottom. The graph and numbering follow [Mathew and Östergård, Figure 1](https://arxiv.org/pdf/1504.01472#page=3). Use the arrow keys to follow coordinates across either boundary and Enter to inspect a vertex.
2. **Find a conflict in another layer.** In the seven-cycle at power three, select layer 0. Try vertex 50. The graph shows no selected neighbor in this layer, but the inspector finds three elsewhere. Switch to Table to see the box from (5, 6, 6) wrap into plane 0.
3. **Prove a maximum.** Open the **SAT** tab and choose cycle length 5 and power 2. Leave the pins off. Choose **Verify set** at target 5 for a witness. Change the target to 6 and choose **Run search** for an UNSAT proof. Save either result as JSON and use **Load result** to check it again. A proof with pins only rules out extensions that keep those vertices.

## Choosing a view

Graph opens first. At power one, Graph shows the cycle and Table marks the two cells covered by each set member. At power two, each numbered square corresponds to a double ring in Graph. At higher powers the graph shows one layer at a time. The arrows below the figure step through occupied layers. For sets with at most 150,000 words, the graph starts on a layer with the most words. The thumbnails show how the first two coordinates change as you vary the third. Above power three, use the coordinate selectors to change the remaining coordinates. Larger sets open on the first word’s layer and follow file order.

From power two onward, Table gives each box a number that repeats in four cells, even across opposite edges. Above power two, bold red numbers mark boxes that start in this section. Italic numbers mark boxes that extend into it. Numbers restart in each section. Select a number and switch to Graph to find the word at its origin. The [mathematical notes](docs/mathematics.md) explain why overlapping boxes detect conflicts.

For sets up to 150,000 words, selecting a vertex checks it against the entire set. The layer thumbnails highlight its neighbors. You can remove selected words or add a vertex with no conflicts. **Restore original** discards those edits. Use the arrow keys to move across a grid. They wrap at the edges.

![Layer controls for the cube of the seven-cycle](docs/explorer.png)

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

Choose **Contact me** below the figure or the Shannon capacity table to find the contact address. Email the complete set or a link to it, the cycle and power, and the source. For a checked set that improves the listed size, **Suggest this bound** prepares a text file to attach. The checker never transmits the coordinates.

Maintainers should accept a new bound only after obtaining the full set, checking the claimed size, verifying independence and confirming its provenance. The website never publishes submissions automatically.

## SAT and proof formats

[Open SAT](https://shannon-capacity-visualization.pages.dev/#sat) to try $C_7^4$ with a target of 108. Choosing a graph or editing a set first carries that choice into SAT.

- **Download DIMACS CNF** exports the current graph, target and pins as a SAT instance. **Load result** checks a solver model, a list of codewords or a saved JSON certificate.
- **Verify set** checks the known construction or your edited set. With pins on small graphs, the checker can translate the set modulo the cycle length to include them. It reports when it used a translation. A failed match leaves the question open.
- **Run search** starts an independent, bounded search on the graph. It can reach its limit even when a known construction meets the target. The result shows how many search nodes it visited, or explains which direct check settled the question.

![Verifying the known 108-word construction for the fourth power of the seven-cycle](docs/sat.png)

Under **Additional constraints**, pin individual vertices by entering one full coordinate tuple per line. For example, enter `0 0 0 0` and `0 0 0 1` on separate lines. **Run search** finds that these two vertices share an edge, so the result is **UNSAT with these pins**. You can also pin all 108 vertices and raise the target to 109. Ruling out an extension proves this set is maximal. A different 109-word set could still exist.

The DIMACS export numbers vertices from 1 in lexicographic order. For a tuple $(a_1,\ldots,a_d)$, the variable is $1+\sum_i a_i n^{d-i}$. Each edge contributes a clause $\neg x_i\lor\neg x_j$. Unit clauses fix pins. A sequential counter requires at least $k$ selected vertices. Export is limited to 1,200,000 clauses.

Load a DIMACS solver model using lines starting with `v`. The **SAT** tab checks the selected vertices against the graph, target and pins. **Check a set** checks independence without a target. Both ignore auxiliary assignments when extracting vertices. Plain coordinate and model imports are limited to 8 MiB and 150,000 selected vertices, or 10,000 when the graph has over 300 million vertices.

Saved JSON witnesses and proofs have a 12 MiB file limit. The vertex limits also apply to JSON witnesses and pins. A saved file includes the graph, target and pins, so opening it restores the problem it certifies.

A slice bound or a check of the pins can settle a problem directly, even on large graphs. Branching and search tree replay support graphs with up to 2,401 vertices. The search budget decreases with graph size, from at most 20,000 nodes to 20 nodes on $C_7^4$. If the search reaches its limit without a witness or proof, the result is **Undecided**. The built-in UNSAT certificates use adjacent-slice bounds, conflicting pins, or a search tree with clique covers. These are graph-specific JSON certificates. The [checker](src/sat/proof.ts) replays them independently of the [search](src/sat/solve.ts). The app does not check DRAT or LRAT files.

## Development

React and TypeScript manage the interface. The [Graph and Table views](src/scene) use SVG and keyboard-accessible HTML controls. Graph edges come from modular adjacency, independently of screen positions. Web Workers handle catalog loading, witness checks, SAT searches and DIMACS generation. Cancelling a task terminates its worker.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium --only-shell
npm run e2e
```

The tests check every catalog witness, compare the encoding with exhaustive assignments on a small graph, reject corrupted proofs and exercise the production build in Chromium. To add a construction, register it in [the catalog](src/data/catalog.ts), add coordinates under [public/constructions](public/constructions) and document the source and reuse terms in [Data sources](#data-sources).

## Deployment

Cloudflare Pages builds `main` with `npm run build` and publishes `dist/` at [shannon-capacity-visualization.pages.dev](https://shannon-capacity-visualization.pages.dev/). Include `_headers` and the hidden `.well-known/` directory. GitHub Checks runs on pushes and pull requests. The separate GitHub Pages workflow only runs manually.

The [Cloudflare headers](public/_headers) allow the inline theme script in [index.html](index.html) by its SHA-256 hash. Update the hash if the script changes, including whitespace. The browser tests run with the same policy.

After deployment, check that `/robots.txt` and `/.well-known/security.txt` return plain text. Confirm the [private reporting link](SECURITY.md) works before renewing the [security contact](public/.well-known/security.txt) each year.

## Research and data

The [capacity reports](src/data/reports.ts) are a snapshot from 20 December 2026. The site separates reported results from local sets and flags provisional claims. The linked sources describe the evidence and any limitations. A finite list cannot guarantee that a newer construction has not appeared.

Each set lists its source next to the bound and in **Codewords**. For the team’s sets, the date beside Itty, Rosin, & Reichman records when the team found those specific codewords. For a product, the links open the individual factors and the date refers to the named factor. Published sources include papers and public datasets. A derived size comes from a public certificate. We check independence and cardinality separately from publication status.

The team’s [3,756 words for the seventh power of the seven-cycle](public/constructions/7-7.txt) are available as plain text. Larger constructions use [compact product certificates](src/data/teamProducts.ts). The [mathematical notes](docs/mathematics.md) explain how to verify them.

### Data sources

Nathaniel Itty, Christopher D. Rosin and Daniel Reichman supplied the unpublished sets for $C_7$ at powers 7–9, $C_{11}$ at powers 5, 7 and 8, $C_{13}$ at powers 4 and 8, and $C_{15}$ at power 7. The last set uses a regrouping of [Henry Chan Jung’s four-coordinate construction](https://doi.org/10.5281/zenodo.24981070) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

For $C_7$ at powers 3 and 4, the [original data](https://doi.org/10.5281/zenodo.22979509) are © 2026 Artem Oktiabrev ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). We removed the headers from [`C7_d3_33_layer_search.txt` and `C7_d4_108_tabu_window.txt`](https://github.com/aoktyabrev/shannon/tree/a2c2b1d50a7e602ec8fc14b989cd6740cc8794b5/sets) and stored the triples as JSON. The coordinates and row order are unchanged. The 108-word bound goes back to [Vesel and Žerovnik](<https://doi.org/10.1016/S0020-0190(01)00229-0>). At power 6, [7-6.txt](public/constructions/7-6.txt) is [Oleksii Stavriianov’s `CC_6_7_1129.txt`](https://doi.org/10.5281/zenodo.22646271) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), unchanged.

For $C_{11}$ at powers 6 and 9, we regrouped [three-coordinate data](https://github.com/spectra-research/shannon-capacity-lean/blob/aa21eeb12b75b0413d3fa9fb4208b5d0bf2c4d65/ShannonBounds/BaseC11Data.lean) from [Buys, Polak and Zuiddam](https://arxiv.org/abs/2607.29681) into [eight blocks](src/data/eleven.json). Nodes `n1` and `n2` in [Zach Sparks’ certificate](https://github.com/zpsparks2026/falsifai-c11-shannon-capacity/blob/943623aa0a4b401e03608f02ffb0b1026673ce4c/certificate.json) specify the products that give 21,913 and 3,245,680 words. See the [construction script](scripts/build_c11_products.py).

Copyright (c) 2026 Pjotr Buys, Sven Polak, Jeroen Zuiddam. All rights reserved. [Apache License 2.0](public/constructions/Apache-2.0.txt).

The following files come from the [data repository](https://github.com/nathanielitty/lower-bounds-for-shannon-capacity/tree/fe8966079013abaac21d1c08441500100f8e3b86) for [Improved lower bounds for the Shannon capacity of odd cycles](https://arxiv.org/abs/2607.21517) by Nathaniel Itty, Christopher D. Rosin, Chase Carstensen and Daniel Reichman. We changed the filenames only.

| File                                      | Original path               | Construction                                                  |
| ----------------------------------------- | --------------------------- | ------------------------------------------------------------- |
| [7-5.txt](public/constructions/7-5.txt)   | `c7/R367.txt`               | [Polak and Schrijver](https://arxiv.org/abs/1808.07438)       |
| [7-10.txt](public/constructions/7-10.txt) | `c7/CC_10_7_134753.txt`     | Itty et al.                                                   |
| [11-3.txt](public/constructions/11-3.txt) | `c11/R148.txt`              | [Baumert et al.](https://arxiv.org/pdf/2607.21517#page=14)    |
| [11-4.txt](public/constructions/11-4.txt) | `CC_4_11_766.txt`           | Itty et al.                                                   |
| [13-6.txt](public/constructions/13-6.txt) | `c13/CC_6_13_62530.txt`     | Itty et al.                                                   |
| [15-3.txt](public/constructions/15-3.txt) | `CC_3_15_383.txt`           | Itty et al.                                                   |
| [15-4.txt](public/constructions/15-4.txt) | `c15/CC_4_15_2842_base.txt` | [de Boer, Buys and Zuiddam](https://arxiv.org/abs/2404.16763) |

For $C_{15}$ at power 8, the [8,076,974 words](https://github.com/nathanielitty/lower-bounds-for-shannon-capacity/blob/fe8966079013abaac21d1c08441500100f8e3b86/c15/CC_8_15_8076974.txt.gz) from [version 2](https://arxiv.org/abs/2607.21517v2) are split across two files. Take all ordered pairs from [the 2,838-word base](public/constructions/15-8-base.txt), varying the second word fastest, then append the [22,730 extra words](public/constructions/15-8-extra.txt) to recover the published order.

The browser generates the cycle and square examples, two products for $C_5$ and the cubes of $C_9$ and $C_{13}$. See [the formulas](src/data/catalog.ts), [Mathew and Östergård, Table 1](https://arxiv.org/abs/1504.01472) and [Bohman, Holzman and Natarajan](https://doi.org/10.37236/2598).
