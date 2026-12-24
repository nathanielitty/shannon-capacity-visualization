# Shannon capacity of odd cycles

Look up an independent set for every odd cycle from $C_5$ through $C_{15}$ at powers 1 through 10. The site compares the constructions in this collection and their products. Newer results may exist, and references may be incomplete. Check the linked sources before citing a bound.

![Independent sets lookup for the seventh strong power of the seven-cycle](docs/lookup.png)

## Finding a set

- Choose **Cycle length** and **Strong power**, or use **Independence numbers** to pick a lower bound. Each number opens a set of that size. The default is the seventh power of the seven-cycle. Select a highlighted vertex to read its coordinates.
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
3. **Prove a maximum.** Open **Graph details** and **Verify with SAT** and choose cycle length 5 and power 2. Leave the pins off. Target 5 gives a witness. Target 6 gives an UNSAT proof. Save either result as JSON and use **Load result** to check it again. A proof with pins only rules out extensions that keep those vertices.

## Choosing a view

Graph opens first. At power one, Graph shows the cycle and Table marks the two cells covered by each selected vertex. At power two, each numbered square corresponds to a highlighted vertex. At higher powers the graph shows one layer at a time. The arrows below the figure step through occupied layers. For sets with at most 150,000 words, the graph starts on a layer with the most words. The thumbnails show how the first two coordinates change as you vary the third. Above power three, use the coordinate selectors to change the remaining coordinates. Larger sets open on the first word’s layer and follow file order.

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

Choose **Contact me** at the foot of either page to find the contact address. Email the complete set or a link to it, the cycle and power, and the source. For a checked set that improves the listed size, **Suggest this bound** prepares a text file to attach. The checker never transmits the coordinates.

Maintainers should accept a new bound only after obtaining the full set, checking the claimed size, verifying independence and confirming its provenance. The website never publishes submissions automatically.

## SAT and proof formats

The DIMACS export numbers vertices from 1 in lexicographic order. For a tuple $(a_1,\ldots,a_d)$, the variable is $1+\sum_i a_i n^{d-i}$. Each edge contributes a clause $\neg x_i\lor\neg x_j$. Unit clauses fix pins. A sequential counter requires at least $k$ selected vertices. Export is limited to 1,200,000 clauses.

Load a DIMACS solver model using lines starting with `v`. **Verify with SAT** checks the selected vertices against the graph, target and pins. **Check a set** checks independence without a target. Both ignore auxiliary assignments when extracting vertices. Plain coordinate and model imports are limited to 8 MiB and 150,000 selected vertices, or 10,000 when the graph has over 300 million vertices.

Saved JSON witnesses and proofs have a 12 MiB file limit. The vertex limits also apply to JSON witnesses and pins. A saved file includes the graph, target and pins, so opening it restores the problem it certifies.

The solver checks available witnesses and simple bounds before searching. It can settle a problem from the pins alone even on large graphs. Branching is limited to 512 vertices and 20,000 nodes. The same limits apply when replaying search trees. An exhausted search budget gives **Undecided**. The built-in UNSAT certificates use adjacent-slice bounds, conflicting pins, or a search tree with clique covers. These are graph-specific JSON certificates. The [checker](src/sat/proof.ts) replays them independently of the [search](src/sat/solve.ts). The app does not check DRAT or LRAT files.

## Development

React and TypeScript manage the interface. The [Graph and Table views](src/scene) use SVG and keyboard-accessible HTML controls. Graph edges come from modular adjacency, independently of screen positions. Web Workers handle catalog loading, witness checks, SAT searches and DIMACS generation. Cancelling a task terminates its worker.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium --only-shell
npm run e2e
```

The tests check every catalog witness, compare the encoding with exhaustive assignments on a small graph, reject corrupted proofs and exercise the production build in Chromium. To add a construction, register it in [the catalog](src/data/catalog.ts), add coordinates under [public/constructions](public/constructions) and document the source and reuse terms in [credits.txt](public/constructions/credits.txt).

## Deployment

Cloudflare Pages builds `main` with `npm run build` and publishes `dist/` at [shannon-capacity-visualization.pages.dev](https://shannon-capacity-visualization.pages.dev/). Include `_headers` and the hidden `.well-known/` directory. GitHub Checks runs on pushes and pull requests. The separate GitHub Pages workflow only runs manually.

The [Cloudflare headers](public/_headers) allow the inline theme script in [index.html](index.html) by its SHA-256 hash. Update the hash if the script changes, including whitespace. The browser tests run with the same policy.

After deployment, check that `/robots.txt` and `/.well-known/security.txt` return plain text. Confirm the [private reporting link](SECURITY.md) works before renewing the [security contact](public/.well-known/security.txt) each year.

## Research and data

The [capacity reports](src/data/reports.ts) are a snapshot from 20 December 2026. The site separates reported results from local sets and flags provisional claims. The linked sources describe the evidence and any limitations. A finite list cannot guarantee that a newer construction has not appeared.

Each set lists its source next to the bound and in **Codewords**. The site credits unpublished sets to Itty, Rosin, & Reichman. For a product, the links open the individual factors. Published sources include papers and public datasets. A derived size comes from a public certificate. We check independence and cardinality separately from publication status.

The team’s [3,756 words for the seventh power of the seven-cycle](public/constructions/7-7.txt) are available as plain text. Larger constructions use [compact product certificates](src/data/teamProducts.ts). The [mathematical notes](docs/mathematics.md) explain how to verify them.

The catalog includes constructions from Nathaniel Itty, Christopher D. Rosin, Chase Carstensen and Daniel Reichman, [Improved lower bounds for the Shannon capacity of odd cycles](https://arxiv.org/abs/2607.21517). The 33- and 108-word examples use [Artem Oktiabrev’s data](https://doi.org/10.5281/zenodo.22979509) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [data credits](public/constructions/credits.txt) for the full provenance and format changes.
