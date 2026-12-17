import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import fs from "node:fs";

const PROJECT_ID = "streamvault-rules-test";
const rules = fs.readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");

async function run() {
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules },
  });

  const now = Date.now();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("videos").doc("v_private").set({
      ownerId: "owner_1",
      accessMode: "PRIVATE",
      allowedEmails: [],
      linkRevoked: false,
      expiresAt: null,
      viewCount: 0,
    });
    await db.collection("videos").doc("v_restricted").set({
      ownerId: "owner_1",
      accessMode: "RESTRICTED",
      allowedEmails: ["friend@example.com"],
      linkRevoked: false,
      expiresAt: now + 3600_000,
      viewCount: 0,
    });
    await db.collection("videos").doc("v_unlisted").set({
      ownerId: "owner_1",
      accessMode: "UNLISTED",
      allowedEmails: [],
      linkRevoked: false,
      expiresAt: now + 3600_000,
      viewCount: 0,
    });
    await db.collection("videos").doc("v_public").set({
      ownerId: "owner_1",
      accessMode: "PUBLIC",
      allowedEmails: [],
      linkRevoked: false,
      expiresAt: null,
      viewCount: 0,
    });
    await db.collection("videos").doc("v_expired").set({
      ownerId: "owner_1",
      accessMode: "PUBLIC",
      allowedEmails: [],
      linkRevoked: false,
      expiresAt: now - 10_000,
      viewCount: 0,
    });
    await db.collection("shareLinks").doc("SVUNLISTED").set({
      shareCode: "SVUNLISTED",
      videoId: "v_unlisted",
      ownerId: "owner_1",
      accessMode: "UNLISTED",
      linkRevoked: false,
      expiresAt: now + 3600_000,
    });
  });

  const ownerDb = testEnv.authenticatedContext("owner_1", { email: "owner@example.com", email_verified: true }).firestore();
  const friendDb = testEnv.authenticatedContext("user_2", { email: "friend@example.com", email_verified: true }).firestore();
  const unverifiedDb = testEnv.authenticatedContext("user_3", { email: "friend@example.com", email_verified: false }).firestore();
  const strangerDb = testEnv.authenticatedContext("user_4", { email: "stranger@example.com", email_verified: true }).firestore();

  // PRIVATE
  await assertSucceeds(ownerDb.collection("videos").doc("v_private").get());
  await assertFails(strangerDb.collection("videos").doc("v_private").get());

  // RESTRICTED (requires verified email in allowedEmails)
  await assertSucceeds(friendDb.collection("videos").doc("v_restricted").get());
  await assertFails(unverifiedDb.collection("videos").doc("v_restricted").get());
  await assertFails(strangerDb.collection("videos").doc("v_restricted").get());

  // UNLISTED (cannot list shareLinks, can get specific shareCode + video)
  await assertFails(strangerDb.collection("shareLinks").get());
  await assertSucceeds(strangerDb.collection("shareLinks").doc("SVUNLISTED").get());
  await assertSucceeds(strangerDb.collection("videos").doc("v_unlisted").get());

  // PUBLIC & EXPIRED
  await assertSucceeds(strangerDb.collection("videos").doc("v_public").get());
  await assertFails(strangerDb.collection("videos").doc("v_expired").get());

  await testEnv.cleanup();
  console.log("All StreamVault Firestore 4-tier ACL security rules passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
