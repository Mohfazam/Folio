import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const read = path => readFileSync(cwd + path, "utf8");
const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
const base = git("rev-parse", "--verify", "--end-of-options", (process.argv[2] ?? "HEAD") + "^{commit}").trim();
const paths = new Set([
  ...git("diff", "--relative", "--no-renames", "--name-only", "-z", base, "--", ".").split("\0"),
  ...git("ls-files", "--others", "--exclude-standard", "-z", "--", ".").split("\0"),
].filter(Boolean));
const handoff = "docs/design/HANDOFF.md";
const rules = "DESIGN.md";
const errors = [];
const changed = pattern => [...paths].some(path => pattern.test(path));
if (changed(/^src\/.*\.(?:tsx|jsx|css|scss|svg)$|^public\//)) {
  if (!paths.has(handoff)) errors.push("Record this UI change, evidence and remaining work in " + handoff);
  if (!paths.has(rules)) errors.push("Review DESIGN.md and update the relevant rule or document why it still applies.");
}
if (changed(/^\.agents\/skills\//) !== paths.has("skills-lock.json")) {
  errors.push("Review installed skill files and skills-lock.json together.");
}
const design = read(rules);
for (const [, key, value] of read("src/app/globals.css").split(":root {")[1].split("}")[0].matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
  if (!design.includes("| " + key + " | " + value.trim() + " |")) errors.push("Reconcile DESIGN.md with " + key);
}
for (const name of Object.keys(JSON.parse(read("skills-lock.json")).skills)) {
  if (!name.startsWith("charles-")) continue;
  if (!read(".agents/skills/" + name + "/SKILL.md").includes("name: " + name)) errors.push("Check skill " + name);
  if (!read("AGENTS.md").includes(name)) errors.push("Document when to use " + name);
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else console.log("Design checks passed against " + base.slice(0, 10) + ". Review the actual UI and wording separately.");
