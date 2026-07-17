# Sentence Structure Analysis Implementation Plan

> **For agentic workers:** Execute inline in the current workspace because the feature depends on existing uncommitted word-tooltip work. Follow TDD task by task.

**Goal:** Add an immediate sentence-structure analysis action to the existing word tooltip.

**Architecture:** A focused shared module owns the LLM prompt, parsing, and request. A focused Background handler gates configuration and hides provider failures. The existing tooltip controller coordinates selection, cache, request freshness, and safe rendering through testable view helpers.

**Tech Stack:** TypeScript, Chrome MV3 messaging, Vitest, esbuild.

## Global Constraints

- Preserve all existing uncommitted work.
- Do not add dependencies, change IndexedDB schema, bump the extension version, or push.
- Keep new modules below the project file-size limits.

### Task 1: Analysis contract and Background handler

- Add failing tests for the prompt, JSON parser, provider formats, invalid results, API-key gate, success, and generic failure.
- Add the sentence analysis types and message contract.
- Implement the shared analysis module and focused Background handler.
- Wire the handler into the existing Background message switch.
- Run the focused tests and typecheck.

### Task 2: Selection and tooltip UI

- Add failing tests for selected-sentence priority, context fallback, validation, button order, panel states, escaping, caching keys, and stale-response guards.
- Implement focused sentence-selection and sentence-panel view helpers.
- Extend the tooltip controller with mutually exclusive word/sentence modes, page-local cache, and request freshness checks.
- Add responsive styles for the structure summary, component rows, translation, loading, and errors.
- Run focused tests and typecheck.

### Task 3: Acceptance and complete verification

- Extend browser acceptance coverage for button presence, context fallback, selected text, mode switching, and no-key feedback without making a live provider call.
- Review the diff for unrelated edits and file-size violations.
- Run `npm test`, `npm run typecheck`, `npm run build`, and `npm run test:acceptance`.
