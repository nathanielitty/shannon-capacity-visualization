# What a construction proves

On the seven-cycle, you can send three distinguishable symbols in one use of the channel. Choosing independently from those three symbols each time gives $3^3 = 27$ messages in three uses. How does the [33-word construction](../src/data/cube.json) fit **six more**?

## When two messages can be confused

Label the cycle $C_n$ with the integers from $0$ to $n-1$. The channel can confuse neighbors, including $0$ and $n-1$. A word of length $d$ is a vertex of the strong power $C_n^{\boxtimes d}$. Two distinct words share an edge if their symbols are equal or neighbors in **every** coordinate.

On $C_7$, the words $(0,0,0)$ and $(6,1,0)$ share an edge. Change the second word to $(6,2,0)$ and the middle coordinate separates them. A set of words where every pair has such a separating coordinate is an **independent set**.

Write $\alpha(G)$ for the largest size of an independent set in $G$. A construction with $m$ words gives a lower bound on the Shannon capacity. [Lovász's theorem](https://doi.org/10.1109/TIT.1979.1055985) gives the upper bound on the right for odd $n$.

$$
m^{1/d} \leq \Theta(C_n)
= \sup_{r \geq 1} \alpha(C_n^{\boxtimes r})^{1/r}
\leq \vartheta(C_n)
= \frac{n\cos(\pi/n)}{1+\cos(\pi/n)}.
$$

The root puts words of different lengths on the same per-use scale.

## Two examples to try

**Five-cycle, power 2.** The five points are $(2i \bmod 5, i)$ for $i = 0,1,2,3,4$. If two second coordinates are neighbors, their first coordinates differ by two steps. Otherwise the second coordinates already separate the pair. These five points give $\sqrt{5}$, exactly the Lovász upper bound. Thus $\Theta(C_5)=\sqrt{5}$.

**Seven-cycle, power 3.** Group the 33 words by their last coordinate. The seven layers contain 3, 4, 6, 3, 7, 3 and 7 words. A word in layer 0 can conflict with a word in layers 0, 1 or 6. In layers 2 through 5, even a match on both remaining coordinates is safe. For example, both $(0,2,0)$ and $(0,2,5)$ appear in the set. The set of 33 words gives $33^{1/3} \approx 3.207534$. Higher powers improve that lower bound. The Lovász upper bound is about 3.317667.

## Reading a graph layer

The Graph view fixes every word coordinate after the first two. Each vertex in that layer has eight neighbors, counting the edges that wrap across opposite sides. A word in the full power has $3^d-1$ neighbors. In the cube, the remaining 18 neighbors are split evenly between the preceding and following layers.

In the graph of layer 0, the vertex labeled 50 represents $(5,0,0)$. None of the three selected words in that layer blocks it. Three words in other layers do, namely $(4,1,1)$, $(5,6,6)$ and $(5,1,6)$. The inspector checks the full set whenever you select a candidate.

At power two, the numbered grid pairs each selected vertex with a square. In [Figure 1](https://arxiv.org/pdf/1504.01472#page=3), $(3,4)$ belongs to square 5. Its rows are 4 and 0. The numbers identify squares in that drawing and are independent of the SAT variable numbers.

## Reading a packing

Place a box $B(x)=\prod_i \{x_i,(x_i+1)\bmod n\}$ at each word $x$. Two boxes share a cell exactly when their starting symbols are equal or neighbors in every coordinate. So a set of distinct words is independent precisely when its boxes are disjoint. [Mathew and Östergård](https://arxiv.org/pdf/1504.01472#page=3) illustrate this correspondence on the five-cycle.

- **Power 2.** The board shows every cell. A $2\times2$ square can wrap across either edge or both.
- **Power 3.** A box starting in layer $z$ covers planes $z$ and $z+1$ modulo $n$. In the 33-word example, plane 0 shows three squares starting there and seven wrapping from layer 6. Together they occupy 40 of 49 cells. Across all seven planes, each word appears twice.
- **Higher powers.** Fixing cell coordinates $t_3,\dots,t_d$ shows one cross section. A box appears if $x_i$ equals $t_i$ or $t_i-1$ modulo $n$ for every $i\geq3$. A single cross section can reveal a collision but cannot rule out collisions elsewhere.

In Table, each box that meets the section contributes four cells with the same number. The numbering starts at 1 in each section, with local origins first. For instance, in plane 0 of the 33-word example, box 9 is the word $(5,6,6)$. Its four cells lie in rows 6 and 0, in columns 5 and 6. Select it and switch to Graph to see its origin in layer 6.

## Comparing constructions

Concatenating every word in one independent set with every word in another gives a **product**. Two distinct concatenations differ in at least one block, and that block separates them. For $C_7$, pairing 367 words of length five with 10 words of length two gives 3,670 words. The [unpublished set of Itty, Rosin, & Reichman](../public/constructions/7-7.txt) contains 3,756 words, a gain of 86 over that product. Pairing the 367-word set with itself gives 134,689 words. [Itty, Rosin, Carstensen and Reichman](https://arxiv.org/abs/2607.21517) modified that product to fit **64 more words**.

These examples come from the [catalog](../src/data/catalog.ts). Each decimal is a rounded estimate of $m^{1/d}$. The table lists selected examples without claiming current records. [Later work on the seven-cycle](https://teorth.github.io/optimizationproblems/constants/9a.html) has improved the bound further.

| Cycle    | Power |     Words |     Root | Construction                                                            |
| -------- | ----: | --------: | -------: | ----------------------------------------------------------------------- |
| $C_7$    |     5 |       367 | 3.257866 | [Polak and Schrijver](https://arxiv.org/abs/1808.07438)                 |
| $C_7$    |     6 |     1,129 | 3.226876 | [Stavriianov](https://doi.org/10.5281/zenodo.22646271)                  |
| $C_7$    |     7 |     3,756 | 3.240971 | [Itty, Rosin, & Reichman, unpublished](../public/constructions/7-7.txt) |
| $C_7$    |     8 |    12,209 | 3.242164 | [Itty, Rosin, & Reichman, unpublished](../public/constructions/7-8.txt) |
| $C_7$    |     9 |    39,737 | 3.243558 | [Itty, Rosin, & Reichman, unpublished](../public/constructions/7-9.txt) |
| $C_7$    |    10 |   134,753 | 3.258021 | [Itty et al.](https://arxiv.org/abs/2607.21517)                         |
| $C_{11}$ |     6 |    21,913 | 5.289935 | [Six products](../scripts/build_c11_products.py)                        |
| $C_{11}$ |     9 | 3,245,680 | 5.290277 | [Sixteen products](../src/data/eleven.json)                             |
| $C_{13}$ |     6 |    62,530 | 6.300109 | [Itty et al.](https://arxiv.org/abs/2607.21517)                         |
| $C_{15}$ |     4 |     2,842 | 7.301398 | [de Boer, Buys and Zuiddam](https://arxiv.org/abs/2404.16763)           |
| $C_{15}$ |     8 | 8,076,974 | 7.301399 | [Itty et al.](https://arxiv.org/abs/2607.21517v2)                       |

## Checking the team’s five-product constructions

The unpublished certificates for [the 11-cycle at power 8](../public/constructions/11-8.json), [the 13-cycle at power 8](../public/constructions/13-8.json) and [the 15-cycle at power 7](../public/constructions/15-7.json) each give two families of blocks. The row `AH`, for example, pairs every word in block A of the first family with every word in block H of the second.

The [checker](../src/data/teamProducts.ts) verifies that each block is independent and that every pair of products has at least one position where combining the two blocks gives an independent set without duplicates. Thus the products are disjoint and mutually nonadjacent. Their sizes add to 594,052, 2,443,369 and 1,088,489 respectively. The codeword viewer indexes the same products in file order.

## Checking the ninth power of the 11-cycle

The [certificate](../src/data/eleven.json) lists eight independent sets of triples. Each row of `ninth` selects three of those sets. Taking all concatenations gives one product. Its size is the product of the three block sizes.

For every pair of different rows, the [checker](../src/data/bounds.ts) finds a block position where the two lists together form an independent set with no repeated words. This separates every word of one product from every word of the other. Summing the sizes of the sixteen disjoint products gives 3,245,680. The schedules come from [Sparks’ certificate](https://github.com/zpsparks2026/falsifai-c11-shannon-capacity/blob/943623aa0a4b401e03608f02ffb0b1026673ce4c/certificate.json).

## Checking the eighth power of the 15-cycle

The published [coordinate file](https://github.com/nathanielitty/lower-bounds-for-shannon-capacity/blob/fe8966079013abaac21d1c08441500100f8e3b86/c15/CC_8_15_8076974.txt.gz) consists of $B \times B$ followed by $E$. The [base](../public/constructions/15-8-base.txt) contains 2,838 words of length four. The [additional set](../public/constructions/15-8-extra.txt) contains 22,730 words of length eight. Together they give $2{,}838^2 + 22{,}730 = 8{,}076{,}974$ words.

The verifier checks $B$ and $E$ separately. To check across the two sets, mark all four-coordinate words that equal or are adjacent to some member of $B$. A word in $E$ equals or is adjacent to a word in $B \times B$ exactly when **both halves** are marked. The [check](../src/data/bounds.ts) rejects such words. This proves independence without loading all eight million rows at once.

## Checking a claim

The [verifier](../src/math/cycles.ts) checks coordinate ranges, dimensions, duplicates and edges. For dense instances it marks the cells of each box and checks for repeated cells. For sparse instances it can instead index the words. Each coordinate contributes a bitset of earlier words within one cyclic step. A nonempty intersection across all coordinates reveals a conflict or duplicate. Run `npm test` to check every catalog entry. The [data credits](../public/constructions/credits.txt) trace each file to its source.

For each cycle and power, the [lookup](../src/data/bounds.ts) takes the largest available set from the catalog and all products of shorter powers. The Shannon capacity page ranks the resulting rates before rounding. To compare $a^{1/d}$ with $b^{1/e}$, it compares the integers $a^e$ and $b^d$. A tie between two constructions alone says nothing about whether either one attains the capacity.

To prove a size $m$ is **maximum**, you also need an upper bound for that power. One approach uses a Boolean variable $x_v$ for each vertex, a clause $\neg x_u \lor \neg x_v$ for each edge, and a constraint requiring at least $m+1$ selected vertices. A verified UNSAT proof for this unrestricted problem rules out a larger set. With pinned vertices, it only rules out larger sets containing those pins. A timeout leaves the question open.
