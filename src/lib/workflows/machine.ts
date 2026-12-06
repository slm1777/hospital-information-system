export type Step = { id: string; label: string };
export type Edge = { from: string; to: string };

export function allowed(edges: readonly Edge[], done: ReadonlySet<string>, to: string) {
  return edges.some((edge) => edge.to === to && (edge.from === "" ? done.size === 0 : done.has(edge.from)));
}
