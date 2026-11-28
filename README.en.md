# Agent Skills drop-in set (any harness)

> Ten harness-agnostic skills plus a zero-dependency documentation gate toolkit: drop them into `.agents/` and **any** harness or model that understands `SKILL.md` follows the same engineering rules.

[简体中文](README.md) | English

## What this is

A set of engineering conventions and a documentation pipeline that bind to **no particular harness**. The form is plain directories:

- **Skills** are markdown (`SKILL.md` + `references/` + `assets/`), using only standard Agent Skills frontmatter.
- **Gate scripts** are single-file, zero-npm-dependency Node scripts that run locally and decide by exit code.
- No plugin manifest, no slash commands, no hooks, no subagent roster — so nothing has to be adapted per client. The same files work in Codex, pi, opencode, Claude Code, ZCode, DSH, or your own agent.

## Skills

**Four discipline skills** (useful in every project):

| Skill | One-liner | When it triggers |
|---|---|---|
| `project-lifecycle` | Full project lifecycle: recon → contract → small steps → re-verify → record and hand off | Adopting a repo, greenfield start, features, bug fixes, maintenance, refactors/migrations, releases, handoff |
| `systematic-debugging` | Reproduce → narrow → hypothesize → verify → root cause | "This bug makes no sense", "the fix did nothing" |
| `tdd` | Red → green → refactor; test behaviour, not implementation | Implementing a feature or writing a regression test |
| `verification-before-completion` | Re-run the gates and paste real output before claiming done | Right before saying "done" or "all green" |

`project-lifecycle` also carries the **AGENTS repo wiki** (two-level AGENTS files as a repository wiki) and **parallel-safe writing rules**, plus two zero-dependency checkers:

```bash
node .agents/skills/project-lifecycle/scripts/wiki-check.mjs <repo-root>
node .agents/skills/project-lifecycle/scripts/docs-check.mjs <repo-root>
node .agents/skills/project-lifecycle/scripts/docs-check.mjs <repo-root> fix
node .agents/skills/project-lifecycle/scripts/docs-check.mjs <repo-root> snapshot <doc> --next vX.Y
```

**Six documentation entries** (seven-phase docs tree: `docs/01-需求 … 07-治理`):

| Skill | One-liner | When it triggers |
|---|---|---|
| `docs-new` | Greenfield: build the tree, produce PRD→FRD→architecture→contracts→pages→tests→governance, then a readiness receipt | "Set up the docs for this new project" |
| `docs-takeover` | Existing repo: survey, map, fill gaps, receipt | "Take over this repo and backfill the docs" |
| `docs-feature` | One feature or requirement change: impact scan, touch only affected phases | "Which docs does this change touch?" |
| `docs-review` | Independent review and closure: fresh-context review, then receipt | "Are the docs ready to start work?" |
| `docs-rules` | Rules and template library (not an entry point): SSOT map, change-link table, 22 templates | Authoring PRD/FRD/contracts |
| `docs-governance` | Governance layer: three document classes, size budgets, splitting, read contracts, version snapshots | Docs outgrowing themselves |

## Install

### One command (recommended)

```bash
node install.mjs --dest <target-repo>            # project level → <repo>/.agents/ (dir must exist)
node install.mjs --user                        # user level → ~/.agents/
node install.mjs --dest <target-repo> --only project-lifecycle,tdd
node install.mjs --dest <target-repo> --check    # diff only, exit 1 when out of sync
node install.mjs --dest <new-dir> --create        # create the target dir explicitly
```

Result:

```text
<target-repo>/.agents/
├── skills/<ten skills>/
└── scripts/            # docs-ready / docs-gate / doc-snapshot / take-over / doc/ / templates/ / lib/
```

(The target repo's own `AGENTS.md` and repo wiki pages are not copied; unknown names in `--only` produce a warning instead of being skipped silently.)

`install.mjs` is idempotent (per-file content compare, skips identical files) and never deletes extra files — it only reports them.

### Manual copy (no Node required)

```bash
repo="<this repo>"; dst="$HOME/.agents"
mkdir -p "$dst/skills" "$dst/scripts"
cp -r "$repo"/skills/* "$dst/skills/"
cp -r "$repo"/scripts/* "$dst/scripts/"
```

### Where each harness looks

| Harness | Locations | Notes |
|---|---|---|
| Codex CLI | `<repo>/.agents/skills/`, `~/.agents/skills/` | Scans upward from CWD to repo root; `~/.codex/skills` is the deprecated location |
| pi | `<repo>/.agents/skills/`, `~/.agents/skills/` | Project skills load after trusting the repo; also reads `.pi/skills/` |
| opencode | `<repo>/.agents/skills/`, `~/.agents/skills/` | Also `.opencode/skills`, `.claude/skills`; `@skill-name` loads explicitly |
| Claude Code | `.claude/skills/`, `~/.claude/skills/` | Does not read `.agents/`; symlink or copy |
| ZCode | `.agents/skills/`, `~/.agents/skills/`, `.zcode/skills/` | First same-named skill in discovery order wins |
| DSH | `.agents/skills/`, `~/.agents/skills/` | Native discovery roots |
| Anything else | that harness's skill directory | If it reads `SKILL.md`, moving the directory is enough |

> The first six rows are each harness's published convention and may change between versions — check their docs; `.agents/skills/` is the path most harnesses currently share.

## Using the gate scripts

All scripts are zero-dependency and run at the **target project root**:

```bash
# <target-repo>/.agents/docs.config.json  (default tier 1; 3 = seven-phase docs tree)
{ "docTier": 3, "docsGovernance": { "budgets": { "agents": 100 }, "strict": false } }

node .agents/scripts/doc/doc-init.mjs <root> --tier 3 --write
node .agents/scripts/docs-gate.mjs <root> init
node .agents/scripts/docs-gate.mjs <root>              # G1–G11
node .agents/scripts/doc/doc-check.mjs <root>
node .agents/scripts/docs-ready.mjs <root> init --scope new --write
node .agents/scripts/docs-ready.mjs <root> check
node .agents/scripts/docs-ready.mjs <root> approve --review <record>
node .agents/scripts/doc-snapshot.mjs <doc> --next v1.1 --note "..."
```

Every script supports `--json`; exit 0 = pass (warnings allowed) / 1 = errors / 2 = usage error.

## Non-goals

- No CI/CD: gates run locally, the artefacts are exit codes and receipts.
- No role registration or subagent dispatch: skills are rules and process; the current agent executes them.
- No second copy of any rule: define once, point from everywhere else.

## Developing this repo

```bash
node --test tests/                                  # drop-in contract, links, gate scripts, installer
node --test skills/project-lifecycle/scripts/tests/  # skill-internal checkers
```

Structure and red lines: [AGENTS.md](AGENTS.md). History: [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
