// Solver: every person gives once and receives once (a permutation), maximising a score,
// with NO two-person swaps (x[i][j] + x[j][i] <= 1), so every cycle has at least 3 people.
//
// Plain bipartite matching does not forbid swaps, and Hopcroft-Karp alone does not guarantee it.
// Method: best-first branch and bound.
//   1. Hopcroft-Karp: if not even a perfect matching exists, no draw exists (proven).
//   2. Hungarian algorithm solves the weighted assignment relaxation.
//   3. If the optimum has a swap i<->j, branch: forbid i->j, or forbid j->i (every swap-free
//      solution avoids at least one of them). Re-solve each branch and continue with the best open one.
//   4. The first swap-free optimum popped is optimal. If the queue empties, no solution exists (proven).
//   5. If the solve budget (maxNodes) runs out first (it can, when many swaps are tied, for example many disjoint
//      mutual-nomination pairs), a depth-first dive is tried: repeatedly resolve one swap, following the better branch.
//      If it finds a swap-free answer, that valid answer is returned with optimal=false. If not, the result is UNKNOWN,
//      reported as SEARCH_LIMIT_REACHED (this never means "impossible").
import type { Reason, Rng } from "./types";

const FORBID = 1e9;

/** Hopcroft-Karp maximum bipartite matching. adj[u] lists the right-side vertices u may take. */
export function maxMatching(adj: number[][], n: number): number {
  const matchL = new Array<number>(n).fill(-1);
  const matchR = new Array<number>(n).fill(-1);
  const dist = new Array<number>(n).fill(0);
  const bfs = () => {
    const q: number[] = [];
    let found = false;
    for (let u = 0; u < n; u++) {
      if (matchL[u] === -1) { dist[u] = 0; q.push(u); } else dist[u] = -1;
    }
    for (let h = 0; h < q.length; h++) {
      const u = q[h]!;
      for (const v of adj[u]!) {
        const w = matchR[v]!;
        if (w === -1) found = true;
        else if (dist[w] === -1) { dist[w] = dist[u]! + 1; q.push(w); }
      }
    }
    return found;
  };
  const dfs = (u: number): boolean => {
    for (const v of adj[u]!) {
      const w = matchR[v]!;
      if (w === -1 || (dist[w] === dist[u]! + 1 && dfs(w))) { matchL[u] = v; matchR[v] = u; return true; }
    }
    dist[u] = -1;
    return false;
  };
  let m = 0;
  while (bfs()) for (let u = 0; u < n; u++) if (matchL[u] === -1 && dfs(u)) m++;
  return m;
}

/** Hungarian algorithm (minimisation). Returns assignment[row] = column. */
export function hungarian(cost: number[][]): number[] {
  const n = cost.length;
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const p = new Array<number>(n + 1).fill(0);
  const way = new Array<number>(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(n + 1).fill(Infinity);
    const used = new Array<boolean>(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0]!;
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1]![j - 1]! - u[i0]! - v[j]!;
        if (cur < minv[j]!) { minv[j] = cur; way[j] = j0; }
        if (minv[j]! < delta) { delta = minv[j]!; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]!] = u[p[j]!]! + delta; v[j] = v[j]! - delta; } else minv[j] = minv[j]! - delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]!; p[j0] = p[j1]!; j0 = j1; } while (j0);
  }
  const ans = new Array<number>(n).fill(-1);
  for (let j = 1; j <= n; j++) ans[p[j]! - 1] = j - 1;
  return ans;
}

/** optimal=false means the exact search ran out of budget and a valid swap-free answer was found by a quick fallback:
 *  every hard rule holds, but soft preferences (reconnect pairs, keeping pairs) may not be maximal. */
export type SolveResult = { ok: true; perm: number[]; optimal: boolean } | { ok: false; reason: Reason };

interface Node { cost: number; perm: number[]; forbid: Uint8Array }

class MinHeap {
  private a: Node[] = [];
  get size() { return this.a.length; }
  push(x: Node) {
    const a = this.a; a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p]!.cost <= a[i]!.cost) break;
      [a[p], a[i]] = [a[i]!, a[p]!]; i = p;
    }
  }
  pop(): Node | undefined {
    const a = this.a;
    if (!a.length) return undefined;
    const top = a[0]!, last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l]!.cost < a[m]!.cost) m = l;
        if (r < a.length && a[r]!.cost < a[m]!.cost) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!]; i = m;
      }
    }
    return top;
  }
}

/**
 * S[i][j] = score of person i giving to person j, or null if not allowed. Higher is better.
 * Scores must be non-negative integers. Random tie-breaking adds at most 0.01 per edge,
 * so it never outweighs a whole score point for up to 40 people.
 */
export function solveScored(S: (number | null)[][], rng: Rng, maxNodes = 5000): SolveResult {
  const n = S.length;
  const adj = S.map((row) => row.flatMap((v, j) => (v === null ? [] : [j])));
  if (maxMatching(adj, n) < n) return { ok: false, reason: "NO_VALID_MATCHING" };

  const eps = S.map((row) => row.map(() => rng(1000) * 1e-5));
  let solves = 0;
  const evaluate = (forbid: Uint8Array): Node | null => {
    solves++;
    const cost = S.map((row, i) => row.map((v, j) => (v === null || forbid[i * n + j] ? FORBID : -(v + eps[i]![j]!))));
    const perm = hungarian(cost);
    let total = 0;
    for (let i = 0; i < n; i++) {
      const c = cost[i]![perm[i]!]!;
      if (c >= FORBID / 2) return null; // the relaxation had to use a forbidden edge
      total += c;
    }
    return { cost: total, perm, forbid };
  };

  const findSwap = (perm: number[]): [number, number] | null => {
    for (let i = 0; i < n; i++) {
      const j = perm[i]!;
      if (j > i && perm[j] === i) return [i, j];
    }
    return null;
  };

  const heap = new MinHeap();
  const root = evaluate(new Uint8Array(n * n));
  if (!root) return { ok: false, reason: "NO_VALID_MATCHING" };
  heap.push(root);

  /** Depth-first dive from the root: resolve one swap at a time, keeping the better-scoring branch. */
  const dive = (): number[] | null => {
    let node: Node = root;
    let budget = Math.max(200, 20 * n);
    for (;;) {
      const swap = findSwap(node.perm);
      if (!swap) return node.perm;
      let best: Node | null = null;
      for (const [a, b] of [[swap[0], swap[1]], [swap[1], swap[0]]] as const) {
        if (budget-- <= 0) return null;
        const forbid = node.forbid.slice();
        forbid[a * n + b] = 1;
        const child = evaluate(forbid);
        if (child && (!best || child.cost < best.cost)) best = child;
      }
      if (!best) return null; // dead end: unknown, not a proof
      node = best;
    }
  };
  const fallback = (): SolveResult => {
    const perm = dive();
    return perm ? { ok: true, perm, optimal: false } : { ok: false, reason: "SEARCH_LIMIT_REACHED" };
  };

  while (heap.size > 0) {
    const node = heap.pop()!;
    const swap = findSwap(node.perm);
    if (!swap) return { ok: true, perm: node.perm, optimal: true };
    const [i, j] = swap;
    for (const [a, b] of [[i, j], [j, i]] as const) {
      if (solves >= maxNodes) return fallback();
      const forbid = node.forbid.slice();
      forbid[a * n + b] = 1;
      const child = evaluate(forbid);
      if (child) heap.push(child);
    }
  }
  return { ok: false, reason: "NO_VALID_MATCHING" };
}
