# Development plan: 29

Status: draft, 2026-12-16.

This applies the workflow from DeepLearning.AI's [Spec-Driven Development with Coding Agents](https://www.youtube.com/watch?v=hy8UstR2NEg), taught by Paul Everitt of JetBrains, to this game. It covers how to work. [roadmap.md](roadmap.md) covers what to build and in what order.

The idea in short: you decide what and why in written specs, the agent works out how, and you review the result in small steps.

## The course, mapped to this project

| Course chapter | What it teaches | For 29 | Status |
|---|---|---|---|
| 1-5 ([0:00](https://www.youtube.com/watch?v=hy8UstR2NEg)) | Why specs, and the overall workflow | This file | Read |
| 6 ([12:20](https://www.youtube.com/watch?v=hy8UstR2NEg&t=740s)) | Set up the IDE, agent and Git | Roadmap phase 0 | Done on its branch, waiting for your review |
| 7 ([14:50](https://www.youtube.com/watch?v=hy8UstR2NEg&t=890s)) | Write the constitution: mission, tech stack, roadmap | The same three files, plus rules.md | Drafted; rule decisions confirmed 2026-12-16 |
| 8 ([20:15](https://www.youtube.com/watch?v=hy8UstR2NEg&t=1215s)) | Specify one feature | Step 2 below, every phase | |
| 9 ([23:16](https://www.youtube.com/watch?v=hy8UstR2NEg&t=1396s)) | Implement it | Step 3 below, every phase | |
| 10 ([25:20](https://www.youtube.com/watch?v=hy8UstR2NEg&t=1520s)) | Validate and merge | Step 4 below, every phase | |
| 11 ([29:29](https://www.youtube.com/watch?v=hy8UstR2NEg&t=1769s)) | Replan and improve the process | Step 5 below, every phase | |
| 12 ([36:01](https://www.youtube.com/watch?v=hy8UstR2NEg&t=2161s)) | Avoid review fatigue | Step 1 below, and small phases | |
| 13 ([42:46](https://www.youtube.com/watch?v=hy8UstR2NEg&t=2566s)) | Build an MVP to test the specs | End of phase 8 | |
| 14 ([45:52](https://www.youtube.com/watch?v=hy8UstR2NEg&t=2752s)) | Add specs to an existing codebase | Not needed: this project is new | Skip |
| 15 ([50:04](https://www.youtube.com/watch?v=hy8UstR2NEg&t=3004s)) | Turn repeated prompts into skills | After phase 2 | |
| 16 ([57:01](https://www.youtube.com/watch?v=hy8UstR2NEg&t=3421s)) | Keep the workflow independent of one agent | `AGENTS.md` in phase 0 | Written |

### Where this plan differs from the course

- **rules.md is part of the constitution.** The course's sample app has no equivalent, but a card game depends on exact rules.
- **Tests start in phase 1.** The course adds its test setup after the first feature, during replanning.
- **The MVP is not one big step.** The course builds the rest of its roadmap at once as an experiment. Here, rule errors would compound, so the MVP is reached phase by phase.

## Stage A: finish the constitution

1. Review roadmap.md. Ask the agent for changes instead of editing one file by hand, so that related files stay consistent.
2. Confirm the defaults in mission.md and the four open decisions in rules.md. The roadmap says which phase needs each one.
3. Commit the constitution.
4. Complete phase 0.

## Stage B: the feature loop

Repeat for each phase from 1 to 11.

### Step 1. Start clean

- [ ] The previous branch is merged and nothing is left uncommitted.
- [ ] The next roadmap phase is still the right one.
- [ ] The agent has a fresh context (`/clear` in Claude Code), so it relies on the specs and not on memory of old chats.

### Step 2. Specify

The agent creates a branch, interviews you, and writes three files. No code yet.

```text
specs/features/02-cards-and-dealing/
  requirements.md   what it must do, limits, what is out of scope
  plan.md           numbered groups of tasks
  validation.md     how we will know it works
```

> Read AGENTS.md and everything directly under specs/. Start roadmap phase **N**. Create a branch for it. Ask me about any decision the specs leave open, using the AskUserQuestion tool. Then write requirements.md, plan.md and validation.md in specs/features/**NN-name**/. List the rule IDs this phase covers. Do not write code.

Review all three files. Include context and constraints the agent cannot know, and leave out small details such as variable names. Commit the spec.

### Step 3. Implement

Clear the context again, then:

> Implement specs/features/**NN-name**/plan.md. Name the rule ID in each rule test. If a spec is wrong or unclear, stop and ask me instead of guessing. Run the full check command and report the results.

For phases 4, 5 and 6, implement one task group at a time and commit after each. Mistakes there affect everything built later.

### Step 4. Validate

- [ ] Run the game or the tests yourself, and follow validation.md.
- [ ] Read the diff for behavior, structure and match with the spec. Skip minor style points.
- [ ] Step through one or two important tests, so you understand the code you are accepting.
- [ ] Ask for a second look in a fresh context:

> Review this branch against specs/rules.md and its feature spec. Look for rule errors, hidden information reaching a view, and tests that would pass even if the rule were broken. Report problems; do not fix them yet.

- [ ] When you want a change, have the agent update the spec and the code together.
- [ ] Tick the phase in the roadmap, update the changelog, commit and merge.

### Step 5. Replan

On a separate branch if the changes are more than small:

- Does the next phase still make sense? Should any be split, joined or moved?
- Did this phase reveal a missing rule, decision or constraint? Put it in the constitution.
- Did you repeat an instruction? Put it in `AGENTS.md` or a skill.
- New ideas go in `specs/backlog/` as short notes, not straight into the current phase.

Small corrections can be made now. Anything large becomes its own roadmap phase.

## Stage C: check the MVP

After phase 8:

1. Play several complete matches.
2. Ask the agent to compare the game with every spec and list the differences.
3. Treat each difference as a gap in the specs, and fix the spec before the code.
4. Reorder phases 9 to 11 and the Later list using what you learned.

## Stage D: automate the workflow

Write a skill only after doing the job by hand at least twice, so it captures what worked.

| Skill | Does | Create after |
|---|---|---|
| `changelog` | Updates `CHANGELOG.md` before a merge | Phase 1 |
| `feature-spec` | Runs step 2 for the next roadmap phase | Phase 2 |
| `validate-phase` | Runs every check, compares with validation.md and reports | Phase 2 |

Keep them in the repository. Keep general instructions in `AGENTS.md`, which many coding agents can read, so that changing agent does not mean rebuilding the workflow.

## Who does what

| You | The agent |
|---|---|
| Decide rules, scope and priorities | Asks about gaps and suggests options |
| Review and approve each spec | Writes and updates specs |
| Play the game and judge how it feels | Writes code and tests, and runs checks |
| Approve every merge | Reports results honestly, including failures |

## Next actions

1. Review and commit roadmap.md and this file.
2. Do phase 0, starting with Node 24.
3. Start phase 1 with the prompt in step 2.
