# Agent Skills drop-in set (any harness)

> Four harness-agnostic skills plus a zero-dependency documentation gate toolkit: drop them into `.agents/` and **any** harness or model that understands `SKILL.md` follows the same engineering rules.

[简体中文](README.md) | English

## What this is

A set of engineering conventions and a documentation pipeline that bind to **no particular harness**. The form is plain directories:

- **Skills** are markdown (`SKILL.md` + `references/` + `assets/`), using only standard Agent Skills frontmatter.
- **Gate scripts** are single-file, zero-npm-dependency Node scripts that run locally and decide by exit code.
- No plugin manifest, no slash commands, no hooks, no subagent roster — so nothing has to be adapted per client. The same files work in Codex, pi, opencode, Claude Code, ZCode, DSH, or your own agent.

## Skills

**Four skills, one entry point**:

| Skill | One-liner | When it triggers |
|---|---|---|
| `project-lifecycle` | Full project lifecycle: recon → contract → small steps → re-verify → record and hand off; includes the AGENTS repo wiki, the seven-phase docs tree and docs governance | Adopting a repo, greenfield start, features, bug fixes, maintenance, refactors/migrations, releases, handoff, tidying docs |
| `systematic-debugging` | Reproduce → narrow → hypothesize → verify → root cause | "This bug makes no sense", "the fix did nothing" |
| `tdd` | Red → green → refactor; test behaviour, not implementation | Implementing a feature or writing a regression test |
| `verification-before-completion` | Re-run the gates and paste real output before claiming done | Right before saying "done" or "all green" |

`project-lifecycle` is the only entry point; it loads six documentation-related reference sets on demand (progressive disclosure, no standing context cost; development, maintenance, verification and memory references load per scenario):

| Capability | Reference | Load when |
|---|---|---|
| AGENTS repo wiki: root + first-level module pages, feature table / schema map / parallel-write rules R1–R5 | `references/repo-wiki.md` | Building or checking a repo wiki, parallel work |
| Seven-phase docs tree: T0–T3 criteria, build/adopt in eight steps, change links, machine check → independent review → receipt | `references/docs-seven-phase.md` | Setting up a docs baseline, backfilling docs, requirement changes |
| Change records (CR): one file per change, bugs and features in one ledger, four backlog views, legacy migration | `references/change-records.md` | Opening a change, deciding what is next, replacing progress tables |
| Responsibility layers: nine obligation cards, single-agent fallback, multi-agent assembly, review severity and convergence | `references/layers.md` | Configuring roles / multi-agent work, deciding whether a change can close |
| Three document classes: size budgets, splitting, read contracts, version snapshots, shrinking | `references/documentation.md` | Docs outgrowing themselves, snapshot or archive work |
| Seven-phase writing rules and 21 templates (PRD / FRD / API / DATA-MODEL / TEST-PLAN / CHANGE-RECORD …) | `references/doc-pipeline/` | Writing an actual document |

It also ships two zero-dependency checkers (optional accelerators; without Node, follow the manual checklist in the references — the standard does not drop):

```bash
node .agents/skills/project-lifecycle/scripts/wiki-check.mjs <repo-root>
node .agents/skills/project-lifecycle/scripts/docs-check.mjs <repo-root>
node .agents/skills/project-lifecycle/scripts/docs-check.mjs <repo-root> fix
node .agents/skills/project-lifecycle/scripts/docs-check.mjs <repo-root> snapshot <doc> --next vX.Y
```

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
├── skills/<four skills>/
└── scripts/            # docs-ready / docs-gate / doc-snapshot / take-over / doc/ / templates/ / lib/
```

(The target repo's own `AGENTS.md` and repo wiki pages are not copied; unknown names in `--only` produce a warning instead of being skipped silently.)

`install.mjs` is idempotent (per-file content compare, skips identical files) and never deletes extra files — it reports them (leftover whole skill directories show as `EXTRA`, and `--check` exits 1).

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
node .agents/scripts/docs-gate.mjs <root>              # G1–G12
node .agents/scripts/docs-gate.mjs <root> backlog [--topo] [--stale N] [--conflicts]   # change backlog / dependency graph
node .agents/scripts/doc/doc-check.mjs <root>
node .agents/scripts/docs-ready.mjs <root> init --scope new --write
node .agents/scripts/docs-ready.mjs <root> check
node .agents/scripts/docs-ready.mjs <root> approve --review <record>
node .agents/scripts/doc-snapshot.mjs <doc> --next v1.1 --note "..."
```

Every script supports `--json`; exit 0 = pass (warnings allowed) / 1 = errors / 2 = usage error.

## Non-goals

- No CI/CD: gates run locally, the artefacts are exit codes and receipts.
- No role registration or subagent dispatch: skills are rules and process; the current agent executes them. Role-to-obligation mapping lives in `references/layers.md`, not in role names.
- No second copy of any rule: define once, point from everywhere else.

## Developing this repo

```bash
node --test tests/                                  # drop-in contract, links, gate scripts, installer
node --test skills/project-lifecycle/scripts/tests/  # skill-internal checkers
```

Structure and red lines: [AGENTS.md](AGENTS.md). History: [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
