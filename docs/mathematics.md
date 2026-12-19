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

**Seven-cycle, power 3.** Group the 33 words by their last coordinate. The seven layers contain 3, 4, 6, 3, 7, 3 and 7 words. A word in layer 0 can conflict with a word in layers 0, 1 or 6. In layers 2 through 5, even a match on both remaining coordinates is safe. For example, both $(0,2,0)$ and $(0,2,5)$ appear in the set. The [known maximum](https://arxiv.org/pdf/1504.01472#page=7) of 33 gives $33^{1/3} \approx 3.207534$. Higher powers improve that lower bound. The Lovász upper bound is about 3.317667.

## Comparing constructions

Concatenating every word in one independent set with every word in another gives a **product**. Two distinct concatenations differ in at least one block, and that block separates them. For $C_7$, the power-7 example pairs 367 words of length five with 10 words of length two. Pairing the 367-word set with itself gives 134,689 words. [Itty, Rosin, Carstensen and Reichman](https://arxiv.org/abs/2607.21517) modified that product to fit **64 more words**.

These examples come from the [catalog](../src/data/catalog.ts). Each decimal is a rounded estimate of $m^{1/d}$. The table lists selected examples without claiming current records. [Later work on the seven-cycle](https://teorth.github.io/optimizationproblems/constants/9a.html) has improved the bound further.

| Cycle    | Power |   Words |     Root | Construction                                                  |
| -------- | ----: | ------: | -------: | ------------------------------------------------------------- |
| $C_7$    |     5 |     367 | 3.257866 | [Polak and Schrijver](https://arxiv.org/abs/1808.07438)       |
| $C_7$    |     6 |   1,120 | 3.222575 | [Itty et al.](https://arxiv.org/abs/2607.21517)               |
| $C_7$    |     7 |   3,670 | 3.230264 | Product of powers 5 and 2                                     |
| $C_7$    |    10 | 134,753 | 3.258021 | [Itty et al.](https://arxiv.org/abs/2607.21517)               |
| $C_{11}$ |     6 |  21,909 | 5.289774 | [Itty et al.](https://arxiv.org/abs/2607.21517)               |
| $C_{13}$ |     6 |  62,530 | 6.300109 | [Itty et al.](https://arxiv.org/abs/2607.21517)               |
| $C_{15}$ |     4 |   2,842 | 7.301398 | [de Boer, Buys and Zuiddam](https://arxiv.org/abs/2404.16763) |

## Checking a claim

The [verifier](../src/math/cycles.ts) checks coordinate ranges, dimensions, duplicates and edges. For larger sets it marks the cells of a box $\prod_i \{x_i, x_i+1 \bmod n\}$ for each word $x$. Two boxes overlap exactly when the words coincide or share an edge. Run `npm test` to check every catalog entry. The [data credits](../public/constructions/credits.txt) trace each file to its source. The catalog marks a set as `exact` when its size matches the independence number proved for that power, as [summarized by Mathew and Östergård](https://arxiv.org/pdf/1504.01472#page=7).

To prove a size $m$ is **maximum**, you also need an upper bound for that power. One approach uses a Boolean variable $x_v$ for each vertex, a clause $\neg x_u \lor \neg x_v$ for each edge, and a constraint requiring at least $m+1$ selected vertices. A verified UNSAT proof for this unrestricted problem rules out a larger set. With pinned vertices, it only rules out larger sets containing those pins. A timeout leaves the question open.
