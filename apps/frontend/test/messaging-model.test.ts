import { test } from "node:test";
import assert from "node:assert/strict";
import { groupMessages, type Message } from "../src/components/dashboard/messaging/message-model.ts";
const base: Message = { id: "a", channel: "whatsapp", direction: "outbound", status: "sent", contactId: null, callId: null, fromNumber: "business", toNumber: "customer", body: "Hello", createdAt: "2026-12-11T00:00:00Z", errorMessage: null };
test("groups inbound and outbound by customer number and excludes SMS", () => {
  const groups = groupMessages([{...base,id:"b",direction:"inbound",fromNumber:"customer",toNumber:"business",createdAt:"2026-12-12T00:00:00Z"},base,{...base,id:"sms",channel:"sms"}]);
  assert.equal(groups.length,1); assert.deepEqual(groups[0].messages.map(m=>m.id),["a","b"]);
});
test("unknown numbers do not merge",()=>assert.equal(groupMessages([{...base,toNumber:null},{...base,id:"b",toNumber:null}]).length,2));
