// Creates the 8 synthetic demo accounts in Cognito (no emails are sent). Part B runs this once.
// PowerShell:
//   $env:USER_POOL_ID="..."; $env:TEST_USER_PASSWORD="<choose one: 8+ chars, with a lowercase letter and a number>"
//   node scripts/create-test-users.mjs
import { readFileSync } from "node:fs";
import {
  AdminCreateUserCommand, AdminSetUserPasswordCommand, CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";

const people = JSON.parse(readFileSync(new URL("./demo-people.json", import.meta.url), "utf8"));
const { USER_POOL_ID, TEST_USER_PASSWORD, AWS_REGION = "ap-south-1" } = process.env;
if (!USER_POOL_ID || !TEST_USER_PASSWORD) { console.error("Set USER_POOL_ID and TEST_USER_PASSWORD first."); process.exit(1); }
const client = new CognitoIdentityProviderClient({ region: AWS_REGION });

for (const p of people) {
  const email = `${p.name.toLowerCase()}@santashift.test`;
  try {
    await client.send(new AdminCreateUserCommand({
      UserPoolId: USER_POOL_ID, Username: email, MessageAction: "SUPPRESS",
      UserAttributes: [{ Name: "email", Value: email }, { Name: "email_verified", Value: "true" }],
    }));
    console.log("created", email);
  } catch (e) {
    if (e?.name === "UsernameExistsException") console.log("exists ", email);
    else { console.error("failed ", email, e?.name); process.exit(1); }
  }
  await client.send(new AdminSetUserPasswordCommand({
    UserPoolId: USER_POOL_ID, Username: email, Password: TEST_USER_PASSWORD, Permanent: true,
  }));
}
console.log("Done. Password is the TEST_USER_PASSWORD you set. Do not commit it.");
