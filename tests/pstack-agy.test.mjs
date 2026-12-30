import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, normalize, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pluginRoot = join(repoRoot, "plugin");
const skillsDir = join(pluginRoot, "skills");

const ALLOWED_MANIFEST_KEYS = new Set([
  "name",
  "displayName",
  "version",
  "description",
  "author",
  "logo",
  "homepage",
  "repository",
  "suggestedPrompts",
  "disabled",
]);

const ONLY_MODEL_INTERNAL = [
  "benchmark-checklist",
  "typescript-best-practices",
  "unslop",
  "technical-writing",
  "thermo-nuclear-review",
  "thermo-nuclear-code-quality-review",
  "fix-ci",
  "fix-merge-conflicts",
  "get-pr-comments",
  "deslop",
  "no-comments",
  "show-me-your-work",
];

const ONLY_SLASH_SKILLS = [
  "setup-pstack",
  "poteto-help",
  "sharpen",
  "bro",
  "reframe",
  "in-your-own-words",
  "ketchup",
  "ketchup-video",
  "statechart",
  "no-prose",
  "thermos",
  "what-did-i-get-done",
  "automate-me",
  "create-verification-skill",
  "maintain-verification-skill",
  "create-formal-verification-skill",
  "maintain-formal-verification-skill",
];

const BOTH_SKILLS = [
  "poteto-mode",
  "tdd",
  "architect",
  "how",
  "why",
  "arena",
  "interrogate",
  "fanout",
  "teach",
  "recall",
  "reflect",
  "correct",
  "babysit",
  "blast-radius",
  "figure-it-out",
  "make-pr-easy-to-review",
];

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function runSessionHook(sheetContent, extraEnv = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-agy-test-"));
  try {
    const env = { ...process.env, ...extraEnv };
    if (sheetContent !== null) {
      const sheetPath = join(dir, "pstack-models.md");
      writeFileSync(sheetPath, sheetContent, "utf8");
      env.PSTACK_MODELS_SHEET = sheetPath;
    } else {
      env.PSTACK_MODELS_SHEET = join(dir, "nonexistent-pstack-models.md");
    }
    const res = spawnSync("sh", ["./hooks/session-start.sh"], {
      cwd: pluginRoot,
      env,
      encoding: "utf8",
    });
    assert.equal(res.status, 0, `hook exited ${res.status}: ${res.stderr}`);
    assert.equal(res.stderr, "");
    const parsed = JSON.parse(res.stdout);
    // Strict protojson contract: only `{}` or `{"injectSteps":[{"systemMessage":{"systemMessage":"..."}}]}`
    const topKeys = Object.keys(parsed);
    if (topKeys.length > 0) {
      assert.deepEqual(topKeys, ["injectSteps"]);
      assert.ok(Array.isArray(parsed.injectSteps) && parsed.injectSteps.length === 1);
      assert.deepEqual(Object.keys(parsed.injectSteps[0]), ["systemMessage"]);
      assert.deepEqual(Object.keys(parsed.injectSteps[0].systemMessage), ["systemMessage"]);
      assert.equal(typeof parsed.injectSteps[0].systemMessage.systemMessage, "string");
    }
    return parsed;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function walkFiles(dir, extFilter) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, extFilter));
    else if (!extFilter || extFilter(full)) out.push(full);
  }
  return out;
}

describe("Layer 1: pstack-agy plugin layout and customization spec", () => {
  test("has standard AGY plugin root manifest (only allowed fields) and hooks.json with no agents/ or other-harness dirs", () => {
    assert.equal(existsSync(join(pluginRoot, "plugin.json")), true);
    assert.equal(existsSync(join(pluginRoot, "hooks.json")), true);
    assert.equal(existsSync(join(pluginRoot, "hooks/session-start.sh")), true);
    assert.ok((statSync(join(pluginRoot, "hooks/session-start.sh")).mode & 0o111) > 0);

    for (const forbidden of [
      "agents",
      "rules",
      ".claude-plugin",
      ".codex-plugin",
      ".muse-plugin",
      ".grok-plugin",
      "pi",
      "omp",
      "opencode",
      "vibe",
      "grok",
    ]) {
      assert.equal(existsSync(join(pluginRoot, forbidden)), false, `unexpected entry: ${forbidden}`);
    }
    assert.deepEqual(
      walkFiles(pluginRoot, (p) => p.endsWith("/openai.yaml")),
      [],
      "plugin/ must not contain openai.yaml",
    );

    const manifest = JSON.parse(readFileSync(join(pluginRoot, "plugin.json"), "utf8"));
    for (const key of Object.keys(manifest)) {
      assert.ok(ALLOWED_MANIFEST_KEYS.has(key), `unknown top-level plugin.json field: ${key}`);
    }
    assert.equal(manifest.name, "pstack");
    assert.equal(manifest.displayName, "pstack");
    assert.equal(existsSync(join(pluginRoot, manifest.logo)), true);
    assert.ok(Array.isArray(manifest.suggestedPrompts) && manifest.suggestedPrompts.length === 3);
  });

  test("renames swarm skill to fanout and removes all *-tools.md translation files", () => {
    assert.equal(existsSync(join(skillsDir, "swarm")), false);
    assert.equal(existsSync(join(skillsDir, "fanout/SKILL.md")), true);

    const refs = readdirSync(join(skillsDir, "poteto-mode/references"));
    for (const f of refs) {
      assert.equal(f.endsWith("-tools.md"), false, `unexpected mapping file: ${f}`);
      assert.notEqual(f, "grok.md");
    }
    assert.equal(existsSync(join(skillsDir, "setup-pstack/copilot.md")), false);
    assert.equal(existsSync(join(skillsDir, "setup-pstack/references")), false);
  });

  test("contains zero leftover Claude-only, Cursor-only, or multi-platform references", () => {
    const forbidden =
      /agy-tools\.md|codex-tools\.md|copilot-tools\.md|pi-tools\.md|muse-tools\.md|vibe-tools\.md|freehand-tools\.md|AskUserQuestion|AskQuestion|TaskCreate|TaskUpdate|TodoWrite|ScheduleWakeup|SendMessage|subagent_type|run_in_background|pstack:poteto-agent|pstack:comment-sicko|pstack:thermo-nuclear|CLAUDE_CONFIG_DIR|CLAUDE_PLUGIN_ROOT|plugin-dev:skill-development|\.claude\/skills|CLAUDE\.md|pstack-models\.mdc|\.cursor\/|generalPurpose|agent-transcripts|cloud_base_branch|environment:\s*"cloud"|is_background|control-ui|control-cli|create-skill|Claude Code's|\/loop\b|user-invocable:/;
    const files = [
      ...walkFiles(skillsDir, (p) => p.endsWith(".md")),
      ...walkFiles(join(pluginRoot, "hooks"), (p) => p.endsWith(".md") || p.endsWith(".sh") || p.endsWith(".awk")),
    ];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      const m = text.match(forbidden);
      assert.equal(m, null, `forbidden reference "${m?.[0]}" found in ${f}`);
    }
  });

  test("every skill has valid YAML frontmatter, matching name, and stays under Antigravity's 24 KB limit", () => {
    const dirs = readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    assert.equal(dirs.length, 69);
    for (const d of dirs) {
      const skillPath = join(skillsDir, d.name, "SKILL.md");
      assert.equal(existsSync(skillPath), true, `missing SKILL.md in ${d.name}`);
      const size = statSync(skillPath).size;
      assert.ok(size <= 24000, `${d.name}/SKILL.md is ${size} bytes (exceeds 24,000 byte limit)`);
      const text = readFileSync(skillPath, "utf8");
      assert.ok(text.startsWith("---\n"), `missing frontmatter in ${d.name}`);
      const fm = text.slice(4, text.indexOf("\n---\n", 4));
      assert.ok(fm.includes(`name: ${d.name}`), `name mismatch in ${d.name}`);
      assert.match(fm, /^description:/m);
      assert.doesNotMatch(
        fm,
        /^(?:mode|color|reminder|is_background|user-invocable):/m,
        `Cursor-only frontmatter key found in ${d.name}`,
      );
    }
  });

  test("session-start-agy.md direct-entry skills exist and stay model-invocable", () => {
    const hookDoc = readFileSync(join(pluginRoot, "hooks/session-start-agy.md"), "utf8");
    const directSkills = new Set();
    for (const line of hookDoc.split("\n")) {
      if (!/Read the `|enter that skill directly:/.test(line)) continue;
      for (const m of line.matchAll(/`([a-z0-9-]+)`/g)) directSkills.add(m[1]);
    }
    assert.ok(directSkills.size >= 8, `expected >= 8 direct-entry skills, got ${directSkills.size}`);
    for (const skill of directSkills) {
      const skillPath = join(skillsDir, skill, "SKILL.md");
      assert.equal(existsSync(skillPath), true, `missing direct-entry skill: ${skill}`);
      const fm = readFileSync(skillPath, "utf8").split("\n---\n")[0];
      assert.doesNotMatch(fm, /^disable-model-invocation:\s*true$/m, `${skill} must stay model-invocable`);
    }
  });

  test("sheet.awk roles stay synchronized with setup-pstack template", () => {
    const sheetAwk = readFileSync(join(skillsDir, "setup-pstack/scripts/sheet.awk"), "utf8");
    const awkRoles = [...sheetAwk.matchAll(/roles\[\+\+n\]\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
    assert.ok(awkRoles.length > 0, "expected roles in sheet.awk");

    const setupDoc = readFileSync(join(skillsDir, "setup-pstack/SKILL.md"), "utf8");
    const block = setupDoc.match(/```markdown\n([\s\S]*?)\n```/)?.[1] ?? "";
    const docRoles = block
      .split("\n")
      .map((line) => line.match(/^([^:#`\s][^:]*):\s+/)?.[1])
      .filter((role) => role && role !== "session hook");

    assert.deepEqual([...new Set(docRoles)].sort(), [...new Set(awkRoles)].sort());
  });

  test("enforces exhaustive Option 2 tri-state visibility tiering across all 69 skills", () => {
    const dirs = readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    const principleNames = dirs.filter((d) => d.name.startsWith("principle-")).map((d) => d.name);
    assert.equal(principleNames.length, 24);

    const onlyModel = new Set([...principleNames, ...ONLY_MODEL_INTERNAL]);
    const onlySlash = new Set(ONLY_SLASH_SKILLS);
    const both = new Set(BOTH_SKILLS);

    assert.equal(onlyModel.size, 36);
    assert.equal(onlySlash.size, 17);
    assert.equal(both.size, 16);
    for (const n of onlyModel) assert.equal(onlySlash.has(n) || both.has(n), false, `overlap for ${n}`);
    for (const n of onlySlash) assert.equal(both.has(n), false, `overlap for ${n}`);
    assert.equal(onlyModel.size + onlySlash.size + both.size, dirs.length);

    for (const d of dirs) {
      const text = readFileSync(join(skillsDir, d.name, "SKILL.md"), "utf8");
      const fm = text.slice(4, text.indexOf("\n---\n", 4));
      if (onlyModel.has(d.name)) {
        assert.match(fm, /^disable-slash-command:\s*true$/m, `${d.name} must set disable-slash-command: true`);
        assert.doesNotMatch(fm, /^disable-model-invocation:/m, `${d.name} must remain model-discoverable`);
      } else if (onlySlash.has(d.name)) {
        assert.match(fm, /^disable-model-invocation:\s*true$/m, `${d.name} must set disable-model-invocation: true`);
        assert.doesNotMatch(fm, /^disable-slash-command:/m, `${d.name} must remain slash-invocable`);
      } else {
        assert.ok(both.has(d.name), `unclassified skill ${d.name}`);
        assert.doesNotMatch(fm, /^disable-model-invocation:/m, `BOTH skill ${d.name} must stay model-invocable`);
        assert.doesNotMatch(fm, /^disable-slash-command:/m, `BOTH skill ${d.name} must stay slash-invocable`);
      }
    }
  });

  test("USAGE.md and USAGE.zh-CN.md stay in sync with all 69 skills and never cite ONLY_MODEL skills as /commands", () => {
    const dirs = readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    const principleNames = dirs.filter((d) => d.name.startsWith("principle-")).map((d) => d.name);
    const onlyModel = [...principleNames, ...ONLY_MODEL_INTERNAL];
    const slashVisible = [...ONLY_SLASH_SKILLS, ...BOTH_SKILLS];
    const allNames = dirs.map((d) => d.name);

    for (const docName of ["USAGE.md", "USAGE.zh-CN.md"]) {
      const docPath = join(repoRoot, docName);
      assert.equal(existsSync(docPath), true, `missing ${docName}`);
      const text = readFileSync(docPath, "utf8");

      for (const name of onlyModel) {
        const slashRe = new RegExp(`(?<![A-Za-z0-9_.-])\\/${escapeRe(name)}(?![A-Za-z0-9_-])`);
        assert.equal(slashRe.test(text), false, `${docName} must not cite ONLY_MODEL skill as /${name}`);
      }
      for (const name of slashVisible) {
        const slashRe = new RegExp(`(?<![A-Za-z0-9_.-])\\/${escapeRe(name)}(?![A-Za-z0-9_-])`);
        assert.equal(slashRe.test(text), true, `${docName} is missing slash command /${name}`);
      }
      for (const name of allNames) {
        const nameRe = new RegExp(`(\`\\/?${escapeRe(name)}\`|\\/${escapeRe(name)}(?![A-Za-z0-9_-]))`);
        assert.equal(nameRe.test(text), true, `${docName} is missing coverage for skill ${name}`);
      }
    }

    const linkRe = /\[[^\]]+\]\(([^)#]+)(?:#[^)]*)?\)/g;
    for (const docName of ["README.md", "USAGE.md", "USAGE.zh-CN.md"]) {
      const docPath = join(repoRoot, docName);
      const text = readFileSync(docPath, "utf8");
      for (const m of text.matchAll(linkRe)) {
        const target = m[1].trim();
        if (!target || /^(?:https?:|mailto:|customization:|<)/.test(target)) continue;
        const resolved = normalize(join(dirname(docPath), target));
        assert.equal(existsSync(resolved), true, `broken link in ${docName}: ${target} -> ${resolved}`);
      }
    }
  });

  test("all relative Markdown links inside skills/ resolve to existing files or directories", () => {
    const linkRe = /\[[^\]]+\]\(([^)#]+)(?:#[^)]*)?\)/g;
    for (const mdFile of walkFiles(skillsDir, (p) => p.endsWith(".md"))) {
      const text = readFileSync(mdFile, "utf8");
      for (const m of text.matchAll(linkRe)) {
        const target = m[1].trim();
        if (!target || /^(?:https?:|mailto:|customization:|<)/.test(target)) continue;
        const resolved = normalize(join(dirname(mdFile), target));
        assert.equal(existsSync(resolved), true, `broken link in ${mdFile}: ${target} -> ${resolved}`);
      }
    }
  });

  test("upstream.json records valid component versions/SHAs and Antigravity alignment provenance", () => {
    const upstreamPath = join(repoRoot, "upstream.json");
    assert.equal(existsSync(upstreamPath), true, "missing upstream.json");
    const upstream = JSON.parse(readFileSync(upstreamPath, "utf8"));

    for (const key of ["pstack", "cursor-team-kit", "thermos"]) {
      const comp = upstream.components?.[key];
      assert.ok(comp, `missing components.${key} in upstream.json`);
      assert.equal(typeof comp.version, "string");
      assert.ok(comp.version.trim().length > 0, `empty components.${key}.version`);
      assert.match(comp.sha, /^[0-9a-f]{40}$/, `invalid 40-char hex sha for components.${key}`);
    }

    const aligned = upstream.antigravity?.aligned;
    assert.ok(aligned, "missing antigravity.aligned in upstream.json");
    for (const field of ["hubVersion", "cliVersion", "builtinChecksum", "alignedDate"]) {
      assert.equal(typeof aligned[field], "string");
      assert.ok(aligned[field].trim().length > 0, `empty antigravity.aligned.${field}`);
    }
    const prev = aligned.previousBaseline;
    assert.ok(prev, "missing antigravity.aligned.previousBaseline in upstream.json");
    for (const field of ["hubVersion", "alignedDate", "alignedCommit"]) {
      assert.equal(typeof prev[field], "string");
      assert.ok(prev[field].trim().length > 0, `empty antigravity.aligned.previousBaseline.${field}`);
    }

    const latest = upstream.antigravity?.latestChecked;
    assert.ok(latest, "missing antigravity.latestChecked in upstream.json");
    for (const field of ["hubVersion", "cliVersion", "builtinChecksum", "checkedDate"]) {
      assert.equal(typeof latest[field], "string");
      assert.ok(latest[field].trim().length > 0, `empty antigravity.latestChecked.${field}`);
    }
  });

  test("plugin markdown files never cite ONLY_MODEL skills as /slash commands", () => {
    const dirs = readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    const principleNames = dirs.filter((d) => d.name.startsWith("principle-")).map((d) => d.name);
    const onlyModel = [...principleNames, ...ONLY_MODEL_INTERNAL];
    const mdFiles = [
      ...walkFiles(skillsDir, (p) => p.endsWith(".md")),
      ...walkFiles(join(pluginRoot, "hooks"), (p) => p.endsWith(".md")),
    ];
    for (const mdFile of mdFiles) {
      const text = readFileSync(mdFile, "utf8");
      for (const name of onlyModel) {
        const slashRe = new RegExp(`(?<![A-Za-z0-9_.-])\\/${escapeRe(name)}(?![A-Za-z0-9_-])`);
        assert.equal(slashRe.test(text), false, `${mdFile} must not cite ONLY_MODEL skill as /${name}`);
      }
    }
  });

  test("statechart Lean scripts guard Object.prototype lookups (#749) and kill process groups on abort (#744)", () => {
    const irText = readFileSync(join(skillsDir, "statechart/scripts/lean/ir.ts"), "utf8");
    const tcText = readFileSync(join(skillsDir, "statechart/scripts/lean/toolchain.ts"), "utf8");
    const runText = readFileSync(join(skillsDir, "statechart/scripts/lean/run.ts"), "utf8");
    assert.ok(irText.includes("Object.hasOwn(STANDARD_CASE_TAGS"), "ir.ts must guard STANDARD_CASE_TAGS with Object.hasOwn");
    assert.ok(tcText.includes("Object.hasOwn(SUPPORTED_RELEASES"), "toolchain.ts must guard SUPPORTED_RELEASES with Object.hasOwn");
    assert.ok(!tcText.includes("!(version in SUPPORTED_RELEASES)"), "toolchain.ts must not use `in` on SUPPORTED_RELEASES");
    assert.ok(runText.includes("killGroup(child.pid)"), "run.ts must kill child process group via killGroup");
    assert.ok(runText.includes("detached: ownGroup"), "run.ts must detach posix child process group when signal is set");
    assert.equal(existsSync(join(skillsDir, "statechart/scripts/test/lean-case-tag-port.test.ts")), true);
  });
});

describe("Layer 1: official swarm, run_workflow, and anti-crosstalk contracts", () => {
  test("core swarm skills explicitly instruct calling swarm, kill cleanup, and [done] board closeout", () => {
    for (const skill of ["poteto-mode", "fanout", "arena", "interrogate", "thermos", "no-comments", "show-me-your-work"]) {
      const body = readFileSync(join(skillsDir, skill, "SKILL.md"), "utf8");
      assert.ok(
        body.includes("explicitly instructs you to call") || body.includes("explicitly instructs you to use"),
        `${skill} must explicitly instruct calling swarm`,
      );
      assert.ok(body.includes('swarm(action="kill"'), `${skill} must include swarm kill cleanup`);
    }
    for (const skill of ["poteto-mode", "fanout", "arena", "interrogate", "thermos", "no-comments"]) {
      const body = readFileSync(join(skillsDir, skill, "SKILL.md"), "utf8");
      assert.ok(body.includes("[done]"), `${skill} should include official [done] board closeout`);
    }
  });

  test("poteto-mode, fanout, playbooks, and USAGE docs align with Antigravity 2.41.1 / CLI 1.6.4 capabilities", () => {
    const poteto = readFileSync(join(skillsDir, "poteto-mode/SKILL.md"), "utf8");
    assert.ok(poteto.includes("1` worker") && poteto.includes("2–5` vertical slices"));
    assert.ok(poteto.includes("#seq"));
    assert.ok(poteto.includes("swarm_wait"));
    assert.ok(poteto.includes('swarm(action="model"'));
    assert.ok(poteto.includes("run_workflow"));
    assert.ok(poteto.includes('fork: "<member>"'));
    assert.ok(poteto.includes("[checkpoint]"));
    assert.ok(poteto.includes("open_board"));
    assert.ok(poteto.includes('swarm(action="channel"'));
    assert.ok(poteto.includes("trajectory("));
    assert.ok(poteto.includes("with_budget("));
    assert.ok(poteto.includes("tokens_used("));
    assert.ok(poteto.includes("never editing product files"));

    const fanout = readFileSync(join(skillsDir, "fanout/SKILL.md"), "utf8");
    assert.ok(fanout.includes("run_workflow"));
    assert.ok(fanout.includes("#seq"));
    assert.ok(fanout.includes("warm `waiting`"));
    assert.ok(fanout.includes('fork: "<member>"'));
    assert.ok(fanout.includes('swarm(action="channel"'));
    assert.ok(fanout.includes("open_board"));
    assert.ok(fanout.includes("trajectory("));
    assert.ok(fanout.includes("with_budget("));
    assert.ok(fanout.includes("tokens_used("));

    const autoRun = readFileSync(join(skillsDir, "poteto-mode/playbooks/autonomous-run.md"), "utf8");
    assert.ok(autoRun.includes("--reuse-conversation"));
    assert.ok(autoRun.includes("GetSidecars"));
    assert.ok(autoRun.includes("--model="));
    assert.ok(autoRun.includes("pre-gate"));

    for (const docName of ["USAGE.md", "USAGE.zh-CN.md"]) {
      const doc = readFileSync(join(repoRoot, docName), "utf8");
      for (const token of ["fork", "[checkpoint]", "open_board", "channel", "trajectory(", "--reuse-conversation", "with_budget(", "tokens_used(", "/memory"]) {
        assert.ok(doc.includes(token), `${docName} missing Antigravity 2.41.1 / CLI 1.6.4 token: ${token}`);
      }
    }
  });

  test("arena and interrogate enforce blind isolation and explain why swarm beats run_workflow for panels", () => {
    for (const skill of ["arena", "interrogate"]) {
      const body = readFileSync(join(skillsDir, skill, "SKILL.md"), "utf8");
      assert.ok(body.includes("Blind isolation rule"), `${skill} missing blind isolation rule`);
      assert.ok(body.includes("anti-crosstalk"), `${skill} missing anti-crosstalk note`);
      assert.ok(body.includes("run_workflow"), `${skill} should document swarm vs run_workflow rationale`);
    }
  });

  test("supplementary skills route specialized and single read-only tasks through invoke_subagent and AGY-native APIs", () => {
    assert.ok(readFileSync(join(skillsDir, "how/SKILL.md"), "utf8").includes('invoke_subagent(TypeName="research"'));
    assert.ok(readFileSync(join(skillsDir, "teach/SKILL.md"), "utf8").includes('TypeName: "image-generator"'));
    assert.ok(readFileSync(join(skillsDir, "teach/SKILL.md"), "utf8").includes("generative_ui"));
    assert.ok(readFileSync(join(skillsDir, "poteto-mode/SKILL.md"), "utf8").includes('TypeName: "browser"'));
    assert.ok(readFileSync(join(skillsDir, "poteto-mode/SKILL.md"), "utf8").includes("minus subagents, direct messaging, plugins, and MCP servers"));
    assert.ok(readFileSync(join(skillsDir, "poteto-mode/SKILL.md"), "utf8").includes("plan.json"));
    assert.ok(readFileSync(join(skillsDir, "recall/SKILL.md"), "utf8").includes("ConversationService/ListConversations"));
    assert.ok(readFileSync(join(skillsDir, "poteto-mode/playbooks/session-pickup.md"), "utf8").includes("ConversationService/ListConversations"));
    assert.ok(readFileSync(join(skillsDir, "setup-pstack/SKILL.md"), "utf8").includes('swarm(action="models", all=true)'));
    assert.ok(readFileSync(join(skillsDir, "interrogate/SKILL.md"), "utf8").includes("../in-your-own-words/SKILL.md"));
  });

  test("setup-pstack, interrogate, and arena document cli bridge, codex: dispatch, and /tmp/pstack-codex paths", () => {
    for (const skill of ["setup-pstack", "interrogate", "arena"]) {
      const body = readFileSync(join(skillsDir, skill, "SKILL.md"), "utf8");
      assert.ok(body.includes("cli bridge"), `${skill} missing cli bridge documentation`);
      assert.ok(body.includes("codex:"), `${skill} missing codex: token documentation`);
      assert.ok(body.includes("/tmp/pstack-codex"), `${skill} missing /tmp/pstack-codex safe path`);
      assert.ok(body.includes('approval_policy="never"'), `${skill} missing approval_policy="never"`);
    }
    const setupBody = readFileSync(join(skillsDir, "setup-pstack/SKILL.md"), "utf8");
    assert.ok(setupBody.includes("probe-cli-models.sh"), "setup-pstack missing probe-cli-models.sh");
    assert.ok(setupBody.includes("cybersecurity risk"), "setup-pstack missing cyber-filter retry guidance");

    const interrogateBody = readFileSync(join(skillsDir, "interrogate/SKILL.md"), "utf8");
    assert.ok(!interrogateBody.includes("Break this change."), "interrogate worker brief must avoid Break trigger phrasing");
    assert.ok(interrogateBody.includes("Spec & boundary counterexamples"), "interrogate missing spec counterexample axis");
    assert.ok(interrogateBody.includes("Upper-bound scale & latency stress"), "interrogate missing scale/latency axis");
    assert.ok(interrogateBody.includes("Malformed & randomized input resilience"), "interrogate missing randomized resilience axis");
    assert.ok(interrogateBody.includes("cybersecurity risk"), "interrogate missing cyber-filter retry guidance");
  });
});

describe("Layer 1: SessionStart hook and relaxed safe-charset model validation", () => {
  test("injects routing mandate when no model sheet exists", () => {
    const out = runSessionHook(null);
    const msg = out.injectSteps?.[0]?.systemMessage?.systemMessage ?? "";
    assert.ok(msg.includes("You have pstack (Antigravity-native)."));
    assert.ok(!msg.includes("agy-tools.md"));
  });

  test("accepts concrete model IDs, display names, slashes, underscores, and legacy effort suffixes", () => {
    const sheet = [
      "# comment line should be ignored",
      "unknown role: should-never-appear",
      "feature, refactoring: gemini-4-carbon",
      "bug-fix: anthropic/claude-opus-4.6",
      "arena runners: Gemini 4 Neon (High), claude-opus-4-6, gpt-5.4 @xhigh",
      "fanout workers: flash_lite",
      "thermos reviewers: inherit",
      "no-comments reviewer: auto",
    ].join("\n");

    const out = runSessionHook(sheet);
    const msg = out.injectSteps[0].systemMessage.systemMessage;
    assert.ok(msg.includes("feature, refactoring: gemini-4-carbon"));
    assert.ok(msg.includes("bug-fix: anthropic/claude-opus-4.6"));
    assert.ok(msg.includes("arena runners: Gemini 4 Neon (High), claude-opus-4-6, gpt-5.4"));
    assert.ok(msg.includes("fanout workers: flash_lite"));
    assert.ok(msg.includes("thermos reviewers: inherit"));
    assert.ok(msg.includes("no-comments reviewer: auto"));
    assert.ok(!msg.includes("unknown role"));
    assert.ok(!msg.includes("should-never-appear"));
    assert.ok(!msg.includes("ignored the saved line"));
  });

  test("rejects unsafe characters, empty entries, path traversal, and unbalanced parens without leaking raw text", () => {
    const sheet = [
      "feature, refactoring: gemini-4-neon",
      "bug-fix: $(rm -rf /)",
      "perf-issue: model; evil",
      "hillclimb: Gemini 4 (Unclosed",
      "judgment and prose: ../etc/passwd",
      "strongest judgment: ",
      'thermos reviewers: "quoted"',
    ].join("\n");

    const out = runSessionHook(sheet);
    const msg = out.injectSteps[0].systemMessage.systemMessage;
    assert.ok(msg.includes("feature, refactoring: gemini-4-neon"));
    assert.ok(msg.includes("ignored the saved line"));
    for (const role of ["bug-fix", "perf-issue", "hillclimb", "judgment and prose", "strongest judgment", "thermos reviewers"]) {
      assert.ok(msg.includes(`\n${role}`), `expected ignored role: ${role}`);
    }
    assert.ok(!msg.includes("rm -rf"));
    assert.ok(!msg.includes("evil"));
    assert.ok(!msg.includes("Unclosed"));
    assert.ok(!msg.includes("/etc/passwd"));
    assert.ok(!msg.includes('"quoted"'));
  });

  test("session hook: off drops mandate while preserving valid role lines", () => {
    const sheet = [
      "arena runners: gemini-4-neon, claude-opus-4-6",
      "session hook: off",
    ].join("\n");

    const out = runSessionHook(sheet);
    const msg = out.injectSteps[0].systemMessage.systemMessage;
    assert.ok(!msg.includes("You have pstack"));
    assert.ok(msg.includes("arena runners: gemini-4-neon, claude-opus-4-6"));
  });

  test("session hook: off with no role lines emits empty JSON object {}", () => {
    const out = runSessionHook("session hook: off\n");
    assert.deepEqual(out, {});
  });

  test("PSTACK_SESSION_HOOK=off env var suppresses mandate", () => {
    const out = runSessionHook(null, { PSTACK_SESSION_HOOK: "off" });
    assert.deepEqual(out, {});
  });

  test("accepts cli bridge and codex:<slug>(<effort>) tokens and preserves them with session hook: off", () => {
    const sheet = [
      "cli bridge: gemini-4-hydrogen-low",
      "bug-fix: codex:gpt-6.2-sol",
      "interrogate reviewers: claude-opus-5-5-medium, codex:gpt-6.2-astra(high)",
      "arena runners: gemini-4-neon-high, claude-opus-5-5-medium, codex:gpt-6.2-astra(high)",
    ].join("\n");

    const out = runSessionHook(sheet);
    const msg = out.injectSteps[0].systemMessage.systemMessage;
    assert.ok(msg.includes("cli bridge: gemini-4-hydrogen-low"));
    assert.ok(msg.includes("bug-fix: codex:gpt-6.2-sol"));
    assert.ok(msg.includes("interrogate reviewers: claude-opus-5-5-medium, codex:gpt-6.2-astra(high)"));
    assert.ok(msg.includes("arena runners: gemini-4-neon-high, claude-opus-5-5-medium, codex:gpt-6.2-astra(high)"));
    assert.ok(!msg.includes("ignored the saved line"));

    const offOut = runSessionHook(`${sheet}\nsession hook: off\n`);
    const offMsg = offOut.injectSteps[0].systemMessage.systemMessage;
    assert.ok(!offMsg.includes("You have pstack"));
    assert.ok(offMsg.includes("cli bridge: gemini-4-hydrogen-low"));
    assert.ok(offMsg.includes("interrogate reviewers: claude-opus-5-5-medium, codex:gpt-6.2-astra(high)"));
  });

  test("rejects unsafe codex: tokens without leaking raw text", () => {
    const sheet = [
      "cli bridge: gemini-4-hydrogen-low",
      "bug-fix: codex:gpt-6.2-astra(high;rm)",
      "perf-issue: codex:../etc/passwd",
      "interrogate reviewers: codex:gpt-6.2-astra(unclosed",
    ].join("\n");

    const out = runSessionHook(sheet);
    const msg = out.injectSteps[0].systemMessage.systemMessage;
    assert.ok(msg.includes("cli bridge: gemini-4-hydrogen-low"));
    assert.ok(msg.includes("ignored the saved line"));
    for (const role of ["bug-fix", "perf-issue", "interrogate reviewers"]) {
      assert.ok(msg.includes(`\n${role}`), `expected ignored role: ${role}`);
    }
    assert.ok(!msg.includes("high;rm"));
    assert.ok(!msg.includes("/etc/passwd"));
    assert.ok(!msg.includes("unclosed"));
  });
});

describe("Layer 1: probe-cli-models.sh external CLI discovery", () => {
  const probeScript = join(skillsDir, "setup-pstack/scripts/probe-cli-models.sh");

  test("probe-cli-models.sh exists, is executable, parses models_cache.json without reading auth.json, and reserves claude", () => {
    assert.equal(existsSync(probeScript), true);
    assert.ok((statSync(probeScript).mode & 0o111) > 0, "probe-cli-models.sh must be executable");

    const dir = mkdtempSync(join(tmpdir(), "pstack-probe-test-"));
    try {
      const binDir = join(dir, "bin");
      const codexHome = join(dir, "codex-home");
      spawnSync("mkdir", ["-p", binDir, codexHome]);

      const mockCodex = join(binDir, "codex");
      writeFileSync(mockCodex, "#!/bin/sh\necho 'codex-cli 0.999.0-test'\n", "utf8");
      chmodSync(mockCodex, 0o755);

      writeFileSync(
        join(codexHome, "config.toml"),
        'model = "gpt-6.2-sol"\nmodel_reasoning_effort = "medium"\n[profiles.deep]\nmodel = "ignored"\n',
        "utf8",
      );
      writeFileSync(
        join(codexHome, "models_cache.json"),
        JSON.stringify({
          models: [
            {
              slug: "hidden-internal-model",
              display_name: "Hidden",
              visibility: "hidden",
              priority: 0,
              supported_reasoning_levels: [{ effort: "low" }],
            },
            {
              slug: "gpt-6.2-astra",
              display_name: "GPT-6.2-Astra",
              description: "Most capable",
              visibility: "list",
              priority: 2,
              default_reasoning_level: "low",
              supported_reasoning_levels: [{ effort: "low" }, { effort: "high" }, { effort: "xhigh" }],
            },
            {
              slug: "gpt-6.2-sol",
              display_name: "GPT-6.2-Sol",
              description: "Fast coding",
              visibility: "list",
              priority: 1,
              default_reasoning_level: "low",
              supported_reasoning_levels: [{ effort: "low" }, { effort: "medium" }],
            },
          ],
        }),
        "utf8",
      );
      const authPath = join(codexHome, "auth.json");
      writeFileSync(authPath, '{"OPENAI_API_KEY":"SECRET_SHOULD_NEVER_BE_READ"}', "utf8");
      chmodSync(authPath, 0o000);

      const res = spawnSync("sh", [probeScript], {
        env: {
          ...process.env,
          PATH: `${binDir}:${process.env.PATH}`,
          PSTACK_CODEX_BIN: "codex",
          PSTACK_CODEX_HOME: codexHome,
        },
        encoding: "utf8",
      });
      assert.equal(res.status, 0, `probe failed: ${res.stderr}`);
      assert.ok(!res.stdout.includes("SECRET_SHOULD_NEVER_BE_READ"));
      const parsed = JSON.parse(res.stdout);
      assert.equal(parsed.backends.codex.status, "available");
      assert.equal(parsed.backends.codex.installed, true);
      assert.equal(parsed.backends.codex.version, "codex-cli 0.999.0-test");
      assert.equal(parsed.backends.codex.default_model, "gpt-6.2-sol");
      assert.equal(parsed.backends.codex.default_reasoning_effort, "medium");
      assert.deepEqual(
        parsed.backends.codex.models.map((m) => m.slug),
        ["gpt-6.2-sol", "gpt-6.2-astra"],
      );
      assert.deepEqual(parsed.backends.codex.models[1].supported_reasoning_levels, ["low", "high", "xhigh"]);
      assert.equal(parsed.backends.claude.status, "planned");
      assert.equal(parsed.backends.claude.installed, false);
    } finally {
      try { chmodSync(join(dir, "codex-home/auth.json"), 0o600); } catch {}
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("probe-cli-models.sh falls back to config.toml when models_cache.json is absent and handles missing codex binary", () => {
    const dir = mkdtempSync(join(tmpdir(), "pstack-probe-fallback-"));
    try {
      const binDir = join(dir, "bin");
      const codexHome = join(dir, "codex-home");
      spawnSync("mkdir", ["-p", binDir, codexHome]);
      const mockCodex = join(binDir, "codex");
      writeFileSync(mockCodex, "#!/bin/sh\necho 'codex-cli 0.999.0-fallback'\n", "utf8");
      chmodSync(mockCodex, 0o755);
      writeFileSync(join(codexHome, "config.toml"), 'model = "gpt-6.2-sol"\nmodel_reasoning_effort = "high"\n', "utf8");

      const resFallback = spawnSync("sh", [probeScript], {
        env: {
          ...process.env,
          PATH: `${binDir}:${process.env.PATH}`,
          PSTACK_CODEX_BIN: "codex",
          PSTACK_CODEX_HOME: codexHome,
        },
        encoding: "utf8",
      });
      assert.equal(resFallback.status, 0);
      const parsedFallback = JSON.parse(resFallback.stdout);
      assert.equal(parsedFallback.backends.codex.status, "available");
      assert.equal(parsedFallback.backends.codex.source, "config_fallback");
      assert.equal(parsedFallback.backends.codex.models.length, 1);
      assert.equal(parsedFallback.backends.codex.models[0].slug, "gpt-6.2-sol");
      assert.equal(parsedFallback.backends.codex.models[0].default_reasoning_level, "high");

      const resMissing = spawnSync("sh", [probeScript], {
        env: {
          ...process.env,
          PSTACK_CODEX_BIN: "nonexistent-codex-binary-test",
          PSTACK_CODEX_HOME: codexHome,
        },
        encoding: "utf8",
      });
      assert.equal(resMissing.status, 0);
      const parsedMissing = JSON.parse(resMissing.stdout);
      assert.equal(parsedMissing.backends.codex.status, "unavailable");
      assert.equal(parsedMissing.backends.codex.installed, false);
      assert.deepEqual(parsedMissing.backends.codex.models, []);
      assert.equal(parsedMissing.backends.claude.status, "planned");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("Layer 1: technical-writing prose and doc-drift scripts", () => {
  const twDir = join(skillsDir, "technical-writing");
  const checkProse = join(twDir, "scripts/check-prose.py");
  const checkDrift = join(twDir, "scripts/check-doc-drift.sh");

  test("scripts exist, are executable, and SKILL.md documents them and passes check-prose.py with zero hard hits", () => {
    assert.equal(existsSync(checkProse), true);
    assert.equal(existsSync(checkDrift), true);
    assert.ok((statSync(checkProse).mode & 0o111) > 0, "check-prose.py must be executable");
    assert.ok((statSync(checkDrift).mode & 0o111) > 0, "check-doc-drift.sh must be executable");

    const skillPath = join(twDir, "SKILL.md");
    const skillText = readFileSync(skillPath, "utf8");
    assert.ok(skillText.includes("Simplified Technical Chinese"));
    assert.ok(skillText.includes("Edit fidelity and boundaries"));
    assert.ok(skillText.includes("check-prose.py"));
    assert.ok(skillText.includes("check-doc-drift.sh"));

    const res = spawnSync("python3", [checkProse, skillPath], { encoding: "utf8" });
    assert.equal(res.status, 0, `check-prose.py failed on SKILL.md:\n${res.stdout}\n${res.stderr}`);
    assert.match(res.stderr, /-- 0 hard, \d+ soft/);

    const usageZhPath = join(repoRoot, "USAGE.zh-CN.md");
    const usageZhRes = spawnSync("python3", [checkProse, usageZhPath], { encoding: "utf8" });
    assert.equal(usageZhRes.status, 0, `check-prose.py failed on USAGE.zh-CN.md:\n${usageZhRes.stdout}\n${usageZhRes.stderr}`);
    assert.equal(usageZhRes.stderr.trim(), "-- 0 hard, 0 soft");
  });

  test("check-prose.py catches ZH/EN hard and soft rules, mixed quotes, ignores frontmatter/fences/backticks, and allows English contractions", () => {
    const zhSample = [
      "系统在进行适当配置后必须使用Python执行测试,通过1~5次校验。",
      "这是关于用户的权限的变更的说明，并且这个功能开箱即用。",
      "这一段描述性文字特意写得超过五十个计数单位以便验证检查脚本可以准确识别过长的中文句子并输出对应的软规则提示信息。",
    ].join("\n");

    const zhRes = spawnSync("python3", [checkProse, "--lang", "zh", "-"], {
      input: zhSample,
      encoding: "utf8",
    });
    assert.equal(zhRes.status, 1, `expected hard hits for ZH sample:\n${zhRes.stdout}\n${zhRes.stderr}`);
    for (const rule of [
      "zh-wrapper-verb",
      "zh-vague",
      "zh-requirement",
      "zh-spacing",
      "zh-punct",
      "zh-range",
      "zh-de-chain",
      "zh-filler",
      "sentence-length",
    ]) {
      assert.ok(zhRes.stdout.includes(`[${rule} `), `missing ZH rule ${rule} in:\n${zhRes.stdout}`);
    }

    const enSample = [
      "---",
      "description: perform various checks",
      "---",
      "```sh",
      "echo perform various",
      "```",
      "<!-- perform various -->",
      "Don't panic when checking `various` flags.",
      "This service needs to perform a validation for various inputs.",
      "Simply utilize this helper — e.g. on boot.",
    ].join("\n");

    const enRes = spawnSync("python3", [checkProse, "-"], {
      input: enSample,
      encoding: "utf8",
    });
    assert.equal(enRes.status, 1, `expected hard hits for EN sample:\n${enRes.stdout}\n${enRes.stderr}`);
    for (const rule of ["en-requirement", "en-wrapper-verb", "en-vague", "en-filler", "en-emdash", "en-latin"]) {
      assert.ok(enRes.stdout.includes(`[${rule} `), `missing EN rule ${rule} in:\n${enRes.stdout}`);
    }
    assert.ok(!enRes.stdout.includes(":2:"), "frontmatter must be skipped");
    assert.ok(!enRes.stdout.includes(":5:"), "fenced code block must be skipped");
    assert.ok(!enRes.stdout.includes(":7:"), "HTML comment must be skipped");
    assert.ok(!enRes.stdout.includes("Don't"), "natural English contractions must not be flagged");
    assert.ok(!enRes.stdout.includes(":8:"), "inline code span line with Don't must be clean");

    const quoteRes = spawnSync("python3", [checkProse, "-"], {
      input: 'Use "alpha" here and “beta” there.\n',
      encoding: "utf8",
    });
    assert.equal(quoteRes.status, 1);
    assert.ok(quoteRes.stdout.includes("[quote-style hard]"));

    const cleanRes = spawnSync("python3", [checkProse, "-"], {
      input: "Use this command to run tests.\n运行测试前，先安装依赖。\n",
      encoding: "utf8",
    });
    assert.equal(cleanRes.status, 0, `expected clean bilingual sample:\n${cleanRes.stdout}\n${cleanRes.stderr}`);
    assert.equal(cleanRes.stderr.trim(), "-- 0 hard, 0 soft");

    const codeOnlyZhPunctRes = spawnSync("python3", [checkProse, "-"], {
      input: "`cmd a` / `cmd b` / `cmd c`。\n",
      encoding: "utf8",
    });
    assert.equal(
      codeOnlyZhPunctRes.status,
      0,
      `backtick command list ending in 。 must not be misclassified as EN:\n${codeOnlyZhPunctRes.stdout}\n${codeOnlyZhPunctRes.stderr}`,
    );
    assert.equal(codeOnlyZhPunctRes.stderr.trim(), "-- 0 hard, 0 soft");
  });

  test("check-doc-drift.sh distinguishes current, stale, missing, shallow boundary, post-boundary shallow, and unordered histories", () => {
    const dir = mkdtempSync(join(tmpdir(), "pstack-drift-test-"));
    const git = (cwd, args) => {
      const res = spawnSync(
        "git",
        ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args],
        { cwd, encoding: "utf8" },
      );
      assert.equal(res.status, 0, `git ${args.join(" ")} failed:\n${res.stdout}\n${res.stderr}`);
      return res.stdout.trim();
    };
    const drift = (repo, codePath, docPath) =>
      spawnSync("sh", [checkDrift, "--repo", repo, codePath, docPath], { encoding: "utf8" });

    try {
      const repo = join(dir, "repo");
      spawnSync("mkdir", ["-p", join(repo, "src"), join(repo, "docs")]);
      git(repo, ["init", "-b", "main"]);

      // Same commit touches both code and doc.
      writeFileSync(join(repo, "src/app.js"), "export const v = 1;\n", "utf8");
      writeFileSync(join(repo, "docs/app.md"), "# App v1\n", "utf8");
      git(repo, ["add", "."]);
      git(repo, ["commit", "-m", "init"]);

      let res = drift(repo, "src/app.js", "docs/app.md");
      assert.equal(res.status, 0, res.stdout + res.stderr);
      assert.match(res.stdout, /^current: changed together/);

      // Missing/untracked path.
      res = drift(repo, "src/app.js", "docs/missing.md");
      assert.equal(res.status, 3, res.stdout + res.stderr);
      assert.match(res.stdout, /^can't tell: no commit touches/);

      // Shallow clone where both paths resolve to the shallow boundary commit.
      const shallow = join(dir, "shallow");
      git(dir, ["clone", "--no-local", "--depth", "1", `file://${repo}`, shallow]);
      assert.equal(existsSync(join(shallow, ".git/shallow")), true, "expected .git/shallow in shallow clone");
      res = drift(shallow, "src/app.js", "docs/app.md");
      assert.equal(res.status, 3, res.stdout + res.stderr);
      assert.match(res.stdout, /^can't tell: shallow boundary commit/);

      // New commits above the shallow boundary should still resolve normally.
      writeFileSync(join(shallow, "docs/app.md"), "# App v2\n", "utf8");
      git(shallow, ["add", "docs/app.md"]);
      git(shallow, ["commit", "-m", "doc v2"]);
      writeFileSync(join(shallow, "src/app.js"), "export const v = 2;\n", "utf8");
      git(shallow, ["add", "src/app.js"]);
      git(shallow, ["commit", "-m", "code v2"]);
      res = drift(shallow, "src/app.js", "docs/app.md");
      assert.equal(res.status, 1, res.stdout + res.stderr);
      assert.match(res.stdout, /^stale: code changed after the doc/);

      // Linear history in full repo: stale then current.
      writeFileSync(join(repo, "src/app.js"), "export const v = 2;\n", "utf8");
      git(repo, ["add", "src/app.js"]);
      git(repo, ["commit", "-m", "code v2"]);
      res = drift(repo, "src/app.js", "docs/app.md");
      assert.equal(res.status, 1, res.stdout + res.stderr);
      assert.match(res.stdout, /^stale: code changed after the doc/);

      writeFileSync(join(repo, "docs/app.md"), "# App v2\n", "utf8");
      git(repo, ["add", "docs/app.md"]);
      git(repo, ["commit", "-m", "doc v2"]);
      res = drift(repo, "src/app.js", "docs/app.md");
      assert.equal(res.status, 0, res.stdout + res.stderr);
      assert.match(res.stdout, /^current: doc changed after the code/);

      // Divergent branches merged into HEAD -> unordered commit history.
      git(repo, ["checkout", "-b", "branch-doc"]);
      writeFileSync(join(repo, "docs/app.md"), "# App v3\n", "utf8");
      git(repo, ["add", "docs/app.md"]);
      git(repo, ["commit", "-m", "doc v3"]);

      git(repo, ["checkout", "main"]);
      writeFileSync(join(repo, "src/app.js"), "export const v = 3;\n", "utf8");
      git(repo, ["add", "src/app.js"]);
      git(repo, ["commit", "-m", "code v3"]);

      git(repo, ["merge", "--no-ff", "branch-doc", "-m", "merge branch-doc"]);
      res = drift(repo, "src/app.js", "docs/app.md");
      assert.equal(res.status, 3, res.stdout + res.stderr);
      assert.match(res.stdout, /^can't tell: commit history is unordered/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("Layer 2: agy plugin validate --strict", () => {
  test("passes Antigravity's native plugin validator with zero errors or warnings", () => {
    const which = spawnSync("which", ["agy"], { encoding: "utf8" });
    if (which.status !== 0) return;
    const res = spawnSync("agy", ["plugin", "validate", "--strict", pluginRoot], { encoding: "utf8" });
    assert.equal(res.status, 0, `agy plugin validate failed:\n${res.stdout}\n${res.stderr}`);
  });
});

describe("Layer 3: live Language Server GetAllPlugins registration", () => {
  test("confirms pstack is registered in Antigravity LS with 69 skills, 0 agents, and hooks enabled", async (t) => {
    const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
    const token = process.env.ANTIGRAVITY_CSRF_TOKEN;
    if (!addr || !token) {
      t.skip("ANTIGRAVITY_LS_ADDRESS or ANTIGRAVITY_CSRF_TOKEN not set");
      return;
    }

    const resp = await fetch(`http://${addr}/exa.language_server_pb.LanguageServerService/GetAllPlugins`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-codeium-csrf-token": token,
      },
      body: JSON.stringify({}),
    });
    assert.equal(resp.status, 200, `GetAllPlugins HTTP ${resp.status}`);
    const data = await resp.json();
    const pstack = (data.plugins ?? []).find((p) => p.name === "pstack" && p.isGlobal);
    assert.ok(pstack, "pstack plugin not found in live GetAllPlugins response");

    const dir = (pstack.path ?? "").split("/").at(-1);
    const skillNames = (pstack.skills ?? []).map((s) => s.name);
    const agentNames = (pstack.agents ?? []).map((a) => a?.agent?.name ?? a?.name);

    assert.equal(dir, "pstack");
    assert.equal(Boolean(pstack.disabled), false);
    assert.equal(skillNames.length, 69);
    assert.ok(skillNames.includes("fanout"), "expected fanout skill to be registered");
    assert.ok(!skillNames.includes("swarm"), "pstack must not register a colliding swarm skill");
    assert.equal(agentNames.length, 0, "pstack must register 0 custom agents");
    assert.ok((pstack.hooksJson ?? "").length > 0, "expected hooksJson to be registered");
  });
});
