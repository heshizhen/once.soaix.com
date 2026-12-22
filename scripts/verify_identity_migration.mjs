import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { signIdentity, verifyIdentity, legacyIdentity, identitySecret } from "../src/lib/identity/credential.ts";

const raw = "once_" + "a".repeat(32);
const now = Date.parse("2026-01-01T00:00:00Z");
delete process.env.ONCE_LEGACY_COOKIE_UNTIL;
assert.equal(legacyIdentity(raw, now), null);
process.env.ONCE_LEGACY_COOKIE_UNTIL = "2026-01-02T00:00:00Z";
assert.equal(legacyIdentity(raw, now), raw);
assert.equal(legacyIdentity(raw, Date.parse(process.env.ONCE_LEGACY_COOKIE_UNTIL)), null);
assert.equal(legacyIdentity("once_invalid", now), null);
const signed = signIdentity(legacyIdentity(raw, now));
assert.equal(verifyIdentity(signed), raw);
const hash = value => createHmac("sha256", identitySecret()).update(value).digest("hex");
assert.equal(hash(verifyIdentity(signed)), hash(raw));
assert.equal(verifyIdentity(signed.slice(0,-1) + (signed.endsWith("0") ? "1" : "0")), null);
assert.equal(verifyIdentity(raw), null);
console.log("Identity migration primitive assertions passed");
