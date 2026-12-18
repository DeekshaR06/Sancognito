// OWNER: Part B. In-memory Store for tests (same condition rules as DynamoDB).
import type { Item } from "./models";
import { ConditionFailed, type Cond, type Op, type Store } from "./store";

export class MemoryStore implements Store {
  private data = new Map<string, Item>();
  private k = (pk: string, sk: string) => `${pk}\u0000${sk}`;
  async get<T extends Item>(pk: string, sk: string) { return structuredClone(this.data.get(this.k(pk, sk))) as T | undefined; }
  async query<T extends Item>(pk: string, skPrefix?: string) {
    return [...this.data.values()].filter((i) => i.pk === pk && (!skPrefix || i.sk.startsWith(skPrefix)))
      .sort((a, b) => a.sk.localeCompare(b.sk)).map((i) => structuredClone(i)) as T[];
  }
  async transact(ops: Op[]) {
    const ok = (pk: string, sk: string, c?: Cond) => {
      if (!c) return true;
      const cur = this.data.get(this.k(pk, sk));
      return "notExists" in c ? !cur : !!cur && cur[c.attr] === c.equals;
    };
    for (const o of ops) {
      const [pk, sk] = o.type === "put" ? [o.item.pk, o.item.sk] : [o.pk, o.sk];
      if (!ok(pk, sk, o.cond)) throw new ConditionFailed();
    }
    for (const o of ops) {
      if (o.type === "put") this.data.set(this.k(o.item.pk, o.item.sk), structuredClone(o.item));
      else this.data.delete(this.k(o.pk, o.sk));
    }
  }
}
