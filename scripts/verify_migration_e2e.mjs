import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

const base = process.env.ONCE_BASE_URL || "http://localhost:3000";
const raw = () => "once_" + randomUUID().replaceAll("-", "");
const a = raw(), b = raw();
const hash = value => createHmac("sha256", process.env.ONCE_IDENTITY_HMAC_SECRET).update(value).digest("hex");
const db = await mysql.createConnection({uri: process.env.MYSQL_URL, serverPublicKey: readFileSync(process.env.ONCE_MYSQL_PUBLIC_KEY_FILE, "utf8")});
const ids = [randomUUID(), randomUUID()].sort();
try {
  for (const [i, token] of [a,b].entries()) {
    await db.execute("INSERT INTO identities (id, token_hash, masked_id) VALUES (?, ?, ?)", [ids[i], hash(token), "once_test"]);
  }
  await db.execute("INSERT INTO pair_exclusions (user_low_id,user_high_id,reason) VALUES (?,?,'matched')", ids);
  for (const token of [a,b]) {
    const response = await fetch(base + "/", {headers:{Cookie:"once_anon_token="+token}});
    assert.equal(response.status,200);
    const cookie = response.headers.getSetCookie().find(x=>x.startsWith("once_anon_token=v1."));
    assert.ok(cookie,"Legacy token upgraded");
    assert.ok(cookie.startsWith("once_anon_token=v1."+token+"."));
    const match = await fetch(base+"/api/match",{method:"POST",headers:{Cookie:cookie.split(";")[0],"Content-Type":"application/json"},body:JSON.stringify({duration:30})});
    const result = await match.json();
    assert.equal(result.status,"waiting",JSON.stringify(result));
    const [rows] = await db.execute("SELECT id FROM identities WHERE token_hash=?", [hash(token)]);
    assert.equal(rows.length,1);
    assert.equal(rows[0].id,ids[token===a?0:1]);
  }
  const [rows] = await db.execute("SELECT COUNT(*) AS n FROM pair_exclusions WHERE user_low_id=? AND user_high_id=?",ids);
  assert.equal(Number(rows[0].n),1);
  console.log("Legacy migration preserves MySQL identity and permanent exclusion");
} finally {
  await db.execute("DELETE FROM match_queue WHERE identity_id IN (?,?)",ids);
  await db.execute("DELETE FROM pair_exclusions WHERE user_low_id=? AND user_high_id=?",ids);
  await db.execute("DELETE FROM identities WHERE id IN (?,?)",ids);
  await db.end();
}
