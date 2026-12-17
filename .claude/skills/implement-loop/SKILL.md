---
name: implement-loop
description: Implement all open tasks of an approved plan, batch after batch, each batch in a fresh sub-agent that follows /implement. Use when the user runs /implement-loop.
argument-hint: <spec number, e.g. 0001> [instructions for every batch, e.g. "commit each task"]
disable-model-invocation: true
---

Implement every open task of a spec: `$ARGUMENTS`. The first word is the spec number; anything after it is an instruction from the user for every batch.

You are the coordinator. Each batch runs in its own sub-agent, which takes the place of `/clear` and `/implement <number>`. Keep your own context small: do not read the spec, the plan, the code or diffs, and do not do or repeat a sub-agent's work.

1. Find the spec folder: `docs/specs/<number>-*/` or `apps/*/docs/specs/<number>-*/`. If the plan is not `approved` (`grep 'Status:' plan.md`), stop and say so. List the open tasks with `grep '^- \[ \]' tasks.md`. If there are none, go to step 6.
2. **Start one sub-agent** (Agent tool, type `general-purpose`, no worktree) with the prompt below. Never run two at once: they share the working tree. Then wait for its result; do not poll.
3. **Handle its result** by the first line:
   - `QUESTION`: ask the user with AskUserQuestion, with the text and options as the sub-agent wrote them. If the user has to do something by hand, ask them to do it and to report the outcome. Then send the answer word for word to **the same** sub-agent with SendMessage, and go on with this step when it replies. Never answer for the user. If that sub-agent can't be reached any more, start a new one and put the question and the answer at the end of its prompt.
   - `DONE`: go to step 4.
   - `BLOCKED`, or no usable report: show the user the reason and stop.
4. **Show the summary** in the chat: which tasks are finished, the sub-agent's summary, and how many are open. Nothing else from the sub-agent.
5. **Check and go on.** List the open tasks again with `grep`. If the batch ticked no task, or a task it reports as finished is still open, show that and stop, so that the loop can't run in circles. If tasks are open, go to step 2 with a **new** sub-agent. Do not ask the user whether to continue.
6. **Every task ticked:** run `/review-spec <number>` yourself, not in a sub-agent. If it adds follow-up tasks, show them and stop; the user decides whether to run `/implement-loop <number>` again.

If the user writes while a batch runs, pass it on to the sub-agent if it concerns the work. If they want to stop, start no further batch.

## Prompt for the sub-agent

Fill in `<number>` and `<instructions>`; leave out the line with the instructions if there are none.

```text
Read .claude/skills/implement/SKILL.md and follow it for spec <number>, which is the argument the skill expects. Read the file; the Skill tool can't start it. Do exactly one batch. You have a fresh context: everything you need is in the files of the repo.
Instructions from the user for every batch: <instructions>

A coordinator started you, and the user doesn't see your messages. This changes three things in the skill:
- Questions: don't use AskUserQuestion. Where the skill or CLAUDE.md says to ask the user, or a task needs the user to do or approve something, end your turn with a QUESTION report. The answer comes as your next message. Log the question, its options and the answer in the idea file first, then go on with the batch.
- Never guess an answer, and don't skip a task because it needs the user.
- When every task is ticked, don't run /review-spec; the coordinator does that.
Don't commit or push unless the instructions above say so. Don't start sub-agents.

End your turn with exactly one of these reports, starting with the word in capitals:

QUESTION
Text: <starts with the label [implement · <stage>]; understandable without your work: what you found, why it matters>
Options: <2 to 4, each with a label and its effect; the recommended one first, marked "(Recommended)">
Finished so far: <task ids>

DONE
Finished: <task ids with their titles>
Summary: <at most 10 short lines: what works now, deviations from the plan, and anything the user should know or check>
Checks: <tests and quality gate, with the result>
Open: <number of unticked tasks, and the next one>

BLOCKED
Reason: <what stops you, what you tried, and the state of the working tree>
Finished so far: <task ids>
```
