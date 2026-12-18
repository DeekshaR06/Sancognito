// OWNER: Part B
export interface Ctx {
  userId: string;                    // Cognito sub from the validated JWT. Never from the request body.
  params: Record<string, string>;    // path parameters, e.g. eventId
  body: unknown;                     // parsed JSON body or undefined
}
export interface HandlerResult { statusCode: number; body: unknown }
export type Handler = (ctx: Ctx) => Promise<HandlerResult>;
