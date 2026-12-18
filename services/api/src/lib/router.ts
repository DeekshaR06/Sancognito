// OWNER: Part B
import type { Handler } from "./types";

export interface Route { method: string; pattern: string; handler: Handler }

export function matchRoute(routes: Route[], method: string, path: string) {
  const parts = path.split("/").filter(Boolean);
  for (const r of routes) {
    if (r.method !== method) continue;
    const pp = r.pattern.split("/").filter(Boolean);
    if (pp.length !== parts.length) continue;
    const params: Record<string, string> = {};
    let hit = true;
    for (let i = 0; i < pp.length; i++) {
      const p = pp[i]!, v = parts[i]!;
      if (p.startsWith(":")) params[p.slice(1)] = decodeURIComponent(v);
      else if (p !== v) { hit = false; break; }
    }
    if (hit) return { handler: r.handler, params };
  }
  return null;
}
