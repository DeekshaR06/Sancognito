// OWNER: Part B. Thin storage layer so handlers can be tested without AWS.
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient, GetCommand, QueryCommand, TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import type { Item } from "./models";

export type Cond = { notExists: true } | { attr: string; equals: unknown };
export type Op =
  | { type: "put"; item: Item; cond?: Cond }
  | { type: "delete"; pk: string; sk: string; cond?: Cond };

export class ConditionFailed extends Error {}

export interface Store {
  get<T extends Item = Item>(pk: string, sk: string): Promise<T | undefined>;
  query<T extends Item = Item>(pk: string, skPrefix?: string): Promise<T[]>;
  transact(ops: Op[]): Promise<void>;
}

class DynamoStore implements Store {
  private doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
  private table = process.env.TABLE_NAME ?? "";

  async get<T extends Item>(pk: string, sk: string) {
    const r = await this.doc.send(new GetCommand({ TableName: this.table, Key: { pk, sk }, ConsistentRead: true }));
    return r.Item as T | undefined;
  }
  async query<T extends Item>(pk: string, skPrefix?: string) {
    const out: T[] = [];
    let key: Record<string, unknown> | undefined;
    do {
      const r = await this.doc.send(new QueryCommand({
        TableName: this.table, ConsistentRead: true, ExclusiveStartKey: key,
        KeyConditionExpression: skPrefix ? "pk = :pk AND begins_with(sk, :p)" : "pk = :pk",
        ExpressionAttributeValues: skPrefix ? { ":pk": pk, ":p": skPrefix } : { ":pk": pk },
      }));
      out.push(...((r.Items ?? []) as T[]));
      key = r.LastEvaluatedKey;
    } while (key);
    return out;
  }
  async transact(ops: Op[]) {
    const cond = (c?: Cond) => !c ? {} : "notExists" in c
      ? { ConditionExpression: "attribute_not_exists(pk)" }
      : { ConditionExpression: "#a = :v", ExpressionAttributeNames: { "#a": c.attr }, ExpressionAttributeValues: { ":v": c.equals } };
    try {
      await this.doc.send(new TransactWriteCommand({
        TransactItems: ops.map((o) => o.type === "put"
          ? { Put: { TableName: this.table, Item: o.item, ...cond(o.cond) } }
          : { Delete: { TableName: this.table, Key: { pk: o.pk, sk: o.sk }, ...cond(o.cond) } }),
      }));
    } catch (e) {
      if (e instanceof Error && e.name === "TransactionCanceledException") throw new ConditionFailed();
      throw e;
    }
  }
}

let current: Store | undefined;
export const getStore = (): Store => (current ??= new DynamoStore());
export const setStore = (s: Store | undefined) => { current = s; };
