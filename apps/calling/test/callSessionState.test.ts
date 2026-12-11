import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CallSessionState } from "../src/session/CallSessionState.js";

function createSessionState() {
  return new CallSessionState({
    requestId: "request-id",
    contactId: "contact-id",
    clientId: "client-id",
    phoneNumber: "+919876543210",
  });
}

describe("CallSessionState transcript reconciliation", () => {
  it("removes an assistant turn when no audio was heard", () => {
    const state = createSessionState();
    state.addAssistantTurn("Opening greeting");

    state.reconcileAssistantTurn("");

    assert.deepEqual(state.transcript, []);
  });

  it("keeps only the heard part of an interrupted assistant turn", () => {
    const state = createSessionState();
    state.addUserTurn("Hello");
    state.addAssistantTurn("Hello, which language would you prefer?");

    state.reconcileAssistantTurn("Hello, —");

    assert.deepEqual(
      state.transcript.map(({ speaker, text, isComplete }) => ({ speaker, text, isComplete })),
      [
        { speaker: "user", text: "Hello", isComplete: true },
        { speaker: "assistant", text: "Hello, —", isComplete: false },
      ],
    );
  });
});
