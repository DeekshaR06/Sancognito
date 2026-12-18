// OWNER: Part B. Shared helpers for API tests against the deployed app (synthetic accounts only).
import { CognitoIdentityProviderClient, InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";

const { API_URL, USER_POOL_CLIENT_ID, TEST_USER_PASSWORD, AWS_REGION = "ap-south-1" } = process.env;
export const enabled = Boolean(API_URL && USER_POOL_CLIENT_ID && TEST_USER_PASSWORD);

const cognito = new CognitoIdentityProviderClient({ region: AWS_REGION });
export interface Who { name: string; token: string; sub: string }

/** Demo accounts are <name>@santashift.test, created by scripts/create-test-users.mjs. */
export async function signIn(name: string): Promise<Who> {
  const r = await cognito.send(new InitiateAuthCommand({
    AuthFlow: "USER_PASSWORD_AUTH", ClientId: USER_POOL_CLIENT_ID!,
    AuthParameters: { USERNAME: `${name.toLowerCase()}@santashift.test`, PASSWORD: TEST_USER_PASSWORD! },
  }));
  const token = r.AuthenticationResult!.IdToken!;
  const sub = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()).sub as string;
  return { name, token, sub };
}

/** Never throws on HTTP errors, so tests can assert 401, 403 and 404. */
export async function api(who: Who | null, method: string, path: string, body?: unknown) {
  const res = await fetch(API_URL + path, {
    method,
    headers: { ...(who ? { authorization: `Bearer ${who.token}` } : {}), "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as any;
  return { status: res.status, json };
}
