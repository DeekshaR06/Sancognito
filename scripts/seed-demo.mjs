// Fills a real demo event on the deployed API with the 8 synthetic people, then checks the draw preview.
// PowerShell:
//   $env:API_URL="https://....amazonaws.com"; $env:USER_POOL_CLIENT_ID="..."; $env:TEST_USER_PASSWORD="..."
//   node scripts/seed-demo.mjs            (create event, invite, join, profiles, preview)
//   node scripts/seed-demo.mjs --draw     (also close registration and draw)
//   node scripts/seed-demo.mjs --rescue   (also: purchases, Hari withdraws, Santa Rescue preview and confirm)
//   node scripts/seed-demo.mjs --reveal   (also: final reveal; needs $env:REVEAL_DATE="2026-12-18" or earlier, i.e. today or before)
import { readFileSync } from "node:fs";
import { CognitoIdentityProviderClient, InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";

const people = JSON.parse(readFileSync(new URL("./demo-people.json", import.meta.url), "utf8"));
const { API_URL, USER_POOL_CLIENT_ID, TEST_USER_PASSWORD, AWS_REGION = "ap-south-1", REVEAL_DATE = "2026-12-20" } = process.env;
if (!API_URL || !USER_POOL_CLIENT_ID || !TEST_USER_PASSWORD) { console.error("Set API_URL, USER_POOL_CLIENT_ID and TEST_USER_PASSWORD first."); process.exit(1); }
const doRescue = process.argv.includes("--rescue");
const doReveal = process.argv.includes("--reveal");
const doDraw = process.argv.includes("--draw") || doRescue || doReveal;
const cognito = new CognitoIdentityProviderClient({ region: AWS_REGION });

async function signIn(name) {
  const r = await cognito.send(new InitiateAuthCommand({
    AuthFlow: "USER_PASSWORD_AUTH", ClientId: USER_POOL_CLIENT_ID,
    AuthParameters: { USERNAME: `${name.toLowerCase()}@santashift.test`, PASSWORD: TEST_USER_PASSWORD },
  }));
  const token = r.AuthenticationResult.IdToken;
  const sub = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).sub;
  return { token, sub };
}
async function api(who, method, path, body) {
  const res = await fetch(API_URL + path, {
    method, headers: { authorization: `Bearer ${who.token}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path.replace(/\/events\/[^/]+/, "/events/{id}")} -> ${res.status} ${json?.error?.code ?? json?.message ?? ""} ${json?.error?.message ?? ""}`);
  return json;
}

// Keeps the dates in order (registration <= draw <= delivery <= reveal) even when REVEAL_DATE is early.
const onOrBeforeReveal = (d) => (d < REVEAL_DATE ? d : REVEAL_DATE);

const users = {};
for (const p of people) users[p.name] = await signIn(p.name);
console.log("signed in", people.length, "accounts");

const organizer = users[people[0].name];
const { eventId } = await api(organizer, "POST", "/events", {
  name: "SantaShift demo", minBudget: 300, maxBudget: 1000, registrationClosesOn: onOrBeforeReveal("2026-12-18"),
  drawDate: onOrBeforeReveal("2026-12-18"), deliveryDeadline: onOrBeforeReveal("2026-12-19"), revealDate: REVEAL_DATE, organizerPlays: true,
});
console.log("event created:", eventId);

for (const p of people.slice(1)) {
  const { inviteCode } = await api(organizer, "POST", `/events/${eventId}/invitations`, { label: p.name });
  await api(users[p.name], "POST", `/events/${eventId}/join`, { inviteCode, displayName: p.name, city: p.city });
}
console.log("invited and joined:", people.length - 1);

for (const p of people) {
  const ids = (names) => names.map((n) => users[n].sub);
  const view = await api(users[p.name], "PUT", `/events/${eventId}/me/profile`, {
    displayName: p.name, city: p.city, spendMin: p.spendMin, spendMax: p.spendMax, questionnaire: p.questionnaire,
    practical: p.practical, dream: p.dream, surpriseMe: p.surpriseMe, excludes: ids(p.excludes), nominates: ids(p.nominates),
    shareWithSanta: { city: true, questionnaire: true, dream: true },
  });
  console.log(`  ${p.name.padEnd(7)} ${view.status}${view.missing.length ? " missing: " + view.missing.join(",") : ""}`);
}

console.log("summary:", JSON.stringify(await api(organizer, "GET", `/events/${eventId}/organizer-summary`)));
try {
  console.log("draw preview:", JSON.stringify(await api(organizer, "POST", `/events/${eventId}/draw/preview`)));
} catch (e) { console.log("draw preview failed:", e.message, "(expected until the matching engine is merged and deployed)"); }

if (doDraw) {
  await api(organizer, "POST", `/events/${eventId}/close-registration`);
  const d = await api(organizer, "POST", `/events/${eventId}/draw`);
  console.log("drawn, version", d.drawVersion);
  for (const p of people) {
    const a = await api(users[p.name], "GET", `/events/${eventId}/my-assignment`);
    console.log(`  ${p.name.padEnd(7)} gives to ${a.recipient.displayName} (${a.giftStatus})`);
  }
}
let active = people.map((p) => p.name);
if (doRescue) {
  const before = {};
  for (const n of active) before[n] = (await api(users[n], "GET", `/events/${eventId}/my-assignment`)).recipient.displayName;
  const step = (n, g) => api(users[n], "PATCH", `/events/${eventId}/my-assignment/status`, { giftStatus: g });
  const leaver = "Hari";
  // Make the demo interesting: the person who was gifting to the leaver has already bought the gift,
  // one other person has bought, and one other gift has shipped.
  const giverOfLeaver = active.find((n) => before[n] === leaver);
  const others = active.filter((n) => n !== leaver && n !== giverOfLeaver);
  await step(giverOfLeaver, "PURCHASED");
  await step(others[0], "PURCHASED");
  await step(others[1], "PURCHASED"); await step(others[1], "SHIPPED");
  console.log(`gifts: ${giverOfLeaver} (was gifting to ${leaver}) and ${others[0]} purchased, ${others[1]} shipped`);
  console.log(`${leaver} withdraws ->`, JSON.stringify(await api(users[leaver], "POST", `/events/${eventId}/withdraw`)));
  active = active.filter((n) => n !== leaver);
  const prev = await api(organizer, "POST", `/events/${eventId}/recovery/preview`);
  console.log("recovery preview (organizer sees counts only):", JSON.stringify(prev));
  if (!prev.feasible) {
    console.log("Recovery is impossible (" + prev.reason + "). The old draw is kept.");
  } else {
    const c = await api(organizer, "POST", `/events/${eventId}/recovery/commit`, { previewId: prev.previewId });
    console.log("recovery published, draw version", c.drawVersion);
    for (const n of active) {
      const a = await api(users[n], "GET", `/events/${eventId}/my-assignment`);
      console.log(`  ${n.padEnd(7)} gives to ${a.recipient.displayName} (${a.giftStatus})${a.recipient.displayName === before[n] ? "" : "   <- changed"}`);
    }
    for (const n of active) {
      const notes = (await api(users[n], "GET", `/events/${eventId}/me/notifications`)).notifications;
      if (notes.length) console.log(`  private notice for ${n}: ${notes[0].type}`);
    }
  }
}
if (doReveal) {
  try {
    const ev = await api(organizer, "POST", `/events/${eventId}/reveal`);
    console.log("revealed:", ev.revealStatus, ev.status);
    for (const n of active) {
      const r = await api(users[n], "GET", `/events/${eventId}/my-reveal`);
      console.log(`  ${n.padEnd(7)} had Secret Santa: ${r.santa.displayName}`);
    }
  } catch (e) { console.log("reveal failed:", e.message, "(set $env:REVEAL_DATE to today's date or earlier before running)"); }
}
console.log("EVENT_ID=" + eventId);
