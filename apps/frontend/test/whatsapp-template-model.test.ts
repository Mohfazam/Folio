import { test } from "node:test";
import assert from "node:assert/strict";
import { filterTemplates, renderTemplate, templateKey, variablesComplete, type Template } from "../src/components/dashboard/messaging/template-model.ts";
const t: Template = { name: "demo", language: "en", body: "Hi {{1}}, {{2}}", parameterCount: 2, category: "UTILITY" };
test("filters by language and search", () => { assert.deepEqual(filterTemplates([t, {...t, language:"hi"}], "utility", "en"), [t]); });
test("keeps language variants distinct", () => assert.notEqual(templateKey(t), templateKey({...t, language:"hi"})));
test("previews variables without replacing missing values", () => assert.equal(renderTemplate(t,[" Azam ", ""]), "Hi Azam, {{2}}"));
test("requires exact nonblank variable count", () => { assert.equal(variablesComplete(t,["a","b"]),true); assert.equal(variablesComplete(t,["a"]),false); assert.equal(variablesComplete(t,["a"," "]),false); });
