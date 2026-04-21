# Agent Operating Rules

These are the mandatory operating rules for any AI agent working on this project.

1. **Context First**: Before making any suggestion, plan, edit, refactor, or file change:
   - Read `AGENTS.md` (this file)
   - Read `CONTEXT.md`
   - Read any linked files under `docs/ai/`
   - Inspect the actual codebase and verify the context against the code, configs, scripts, and folder structure.

2. **Living Context**: Treat `CONTEXT.md` as the living source of project context:
   - If the file is missing, create it.
   - If it is outdated, incomplete, or contradicts the codebase, update it first.
   - If you discover new architecture, modules, commands, constraints, risks, or conventions, record them in `CONTEXT.md`.

3. **Verify Documentation**: Never assume documentation is correct without verifying against code.
   - Prefer actual package files, lock files, tsconfig, build configs, env templates, CI files, Docker files, test configs, and source structure over stale documentation.

4. **Plan Before Coding**: Before implementing any code change:
   - Summarize your understanding of the relevant area.
   - List impacted files.
   - State assumptions and open questions.
   - Propose a short implementation plan.

5. **Post-Task Updates**: After completing any meaningful task:
   - Update `CONTEXT.md`.
   - Update any affected file in `docs/ai/`.
   - Add: what changed, why it changed, impacted modules, commands to verify, follow-up tasks, known risks or technical debt introduced/discovered.

6. **Adhere to Conventions**: Follow existing project conventions unless explicitly overridden here:
   - Naming, architecture, error handling, validation, testing, logging, security, API design, frontend component patterns.

7. **Validate Changes**: Validation is required after every code change where applicable:
   - Run lint, tests, build/typecheck.
   - Report results clearly.
   - If validation cannot run, explain why and record it in `CONTEXT.md`.

8. **Phased Work**: For any large task, work in phases:
   - Discovery, plan, implementation, validation, context update.

9. **Clarify Ambiguity**: If requirements are ambiguous, ask targeted questions before making broad architectural changes.

10. **Output Style**:
   - Concise
   - Implementation-focused
   - Explicit about assumptions
   - No hidden changes
   - No invented files, commands, frameworks, or modules.
