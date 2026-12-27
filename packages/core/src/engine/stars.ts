/**
 * F8: 3 stars for the optimum, 2 for exceeding it by at most 20 %, 1 for a solution.
 */
export function starsFor(moves: number, optimum: number, solved: boolean, cap = 3): 0 | 1 | 2 | 3 {
  if (!solved) return 0;
  let s: 1 | 2 | 3 = 1;
  if (moves <= optimum) s = 3;
  else if (moves - optimum <= optimum * 0.2) s = 2;
  return Math.max(1, Math.min(s, cap)) as 1 | 2 | 3;
}
