import test from "node:test";
import assert from "node:assert/strict";
const BASE = process.env.API_BASE || "http://localhost:1991/api";

test("GET /events непуст", async () => {
  const r = await fetch(`${BASE}/events`);
  assert.equal(r.status, 200);
  assert.ok((await r.json()).length > 0);
});
test("POST /events → 201 и запись в списке", async () => {
  const r = await fetch(`${BASE}/events`, {method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({id:"t1",owner:"u",title:"X",date:"2025-02-01",start:"10:00",end:"11:00",type:"Работа",categoryId:1})});
  assert.equal(r.status, 201);
  const list = await (await fetch(`${BASE}/events`)).json();
  assert.ok(list.some(e => e.id === "t1"));
});
test("PATCH /events/t1 → 200", async () => {
  const r = await fetch(`${BASE}/events/t1`, {method:"PATCH", headers:{"Content-Type":"application/json"}, body: JSON.stringify({title:"Y"})});
  assert.equal(r.status, 200);
});
test("DELETE /events/t1 → 200", async () => {
  const r = await fetch(`${BASE}/events/t1`, {method:"DELETE"});
  assert.ok([200,204].includes(r.status));
});
test("GET /events/nonexistent → 404", async () => {
  const r = await fetch(`${BASE}/events/nonexistent`);
  assert.equal(r.status, 404);
});