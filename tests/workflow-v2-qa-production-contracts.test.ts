/**
 * Studio V2 QA-04 — PRODUCTION E2E contracts.
 *
 * Audit of 6 Dec 2026: each of the 17 contracts is either
 *  - COVERED: an existing test drives the real entrypoint (no mock of the function under test). The test below fails if
 *    that covering test is renamed or removed, so a pointer cannot rot silently;
 *  - SUPERSEDED by a newer owner decision (kept here with the decision, never re-imposed);
 *  - still TODO: no isolated real adapter yet (browser UI, a QA-only episode, the Windows worker), kept as it.todo.
 * Do not mock the actual entrypoint under test when converting a TODO.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repo = path.resolve(import.meta.dirname, "..");
type Covered = { contract: string; by: [file: string, testName: string][] };

const COVERED: Covered[] = [
  { contract: "P0 Backend: unauthenticated and forged owner command cannot start render, spend TTS credits or modify files",
    by: [["tests/studio-security-routes.test.ts", "every route"],
      ["tests/qa04-scene-file-identity.test.ts", "C1: a page of another site cannot submit or approve"]] },
  { contract: "P0 Backend: reject forged actor, role, evidence, SHA, paths, CSRF and stale browser decisions",
    by: [["tests/studio-scene-production.test.ts", "rejects bad identifiers, hashes, forged media reviews"],
      ["tests/qa04-scene-file-identity.test.ts", "forged actor, path and channel fields are not obeyed"]] },
  { contract: "P0 Backend: script/Storyboard writers invalidate dependent scene approvals under the shared production writer lock",
    by: [["tests/studio-scene-production.test.ts", "a script edit re-opens script, storyboard, assembly and Master only"],
      ["tests/after-preparation.test.ts", "after it a scene edit writes one signed system event and never locks step"]] },
  { contract: "P0 Render: restarted, recovered and retried jobs revalidate fresh scene approval at execution",
    by: [["tests/d232-studio-import.test.ts", "refuses what this Mac did not send"],
      ["tests/d232-studio-import.test.ts", "a newer send of the same scene supersedes"]] },
  { contract: "P0 Render: speculative assets for future scenes do not allow final video production or approval",
    by: [["tests/scenes-any-order.test.tsx", "the assembly waits for ALL scenes"],
      ["tests/studio-scene-production.test.ts", "rejects bad identifiers, hashes, forged media reviews"]] },
  { contract: "P0 Master: assembly accepts only current approval events of all real scene MP4 files",
    by: [["tests/scenes-any-order.test.tsx", "the assembly waits for ALL scenes"]] },
  { contract: "P0 Master: full-episode 1x viewing and exact produced Master byte approval remain separate gates",
    by: [["tests/studio-scene-production.test.ts", "assembly, Master and publishing are three separate human decisions"]] },
  { contract: "P0 Publish: uploader receives only the frozen exact approved Master and no changed/restored file",
    by: [["tests/publish-drive-handoff.test.ts", "refuses bytes that differ from the ledger"]] },
];

/** Contracts a newer owner decision replaced; the old rule must not be re-imposed. */
const SUPERSEDED: { contract: string; decision: string; by: [string, string] }[] = [
  { contract: "P0 Render: next final scene is refused at worker execution, even if it was enqueued earlier",
    decision: "D145 (15 Nov): every scene is independent, in any order; there is no 'next' scene to refuse",
    by: ["tests/scenes-any-order.test.tsx", "the server holds no order between scenes"] },
  { contract: "P1 Audio: real human recitation provenance and rights are verified without TTS substitution",
    decision: "D237 (27 Nov): the Quran is written on screen only; no recitation is uploaded, fetched or generated",
    by: ["tests/d237-verse-without-recitation.test.ts", "مشهد آية بلا تلاوة"] },
];

describe("QA-04 production contracts — audit 6 Dec 2026", () => {
  for (const c of [...COVERED.flatMap((x) => x.by.map((b) => [x.contract, ...b])), ...SUPERSEDED.map((s) => [s.contract, ...s.by])])
    it(`covering test still exists — ${c[0]} ← ${c[1]}`, () => {
      expect(readFileSync(path.join(repo, c[1]!), "utf8")).toContain(c[2]!);
    });
});

describe("QA-04 pending integration acceptance — real entrypoints only", () => {
  // Partly covered: Studio temp files on failure/parallel gates (tests/studio-temp-lifecycle.test.ts) and worker retry
  // history (tests/render-worker-*); an actual Remotion scene cancel on the Windows worker is not isolated yet.
  it.todo("P1 Render: cancel, failure and retry of an actual Remotion scene leave no foreign or leaked temp files");
  // There is no single episode lock by design: the scene ledger, plan, voice and preview index each have their own
  // (src/io/processLock.ts). Concurrent decisions on the ledger: tests/resubmit-keeps-approval-server.test.ts (fix PR).
  it.todo("P1 Render: concurrent Node writer/queue/HTTP paths use the SAME episode artifact lock");
  // Browser-only (needs the e2e UI harness in a running browser).
  it.todo("P1 UI: new MP4 version refreshes preview, drops stale fingerprint and prevents old approval");
  it.todo("P1 UI: invalidation after approval updates status and timestamp notes in the running browser");
  // D223 removed 1x-viewing tracking for the assembly and Master (one click); a scene keeps «شاهدته كاملًا بصوته».
  // A separate viewing receipt would be a new feature (D106 freeze): an owner decision, not a test gap.
  it.todo("P1 UI: capture real 1x audiovisual owner-view receipt independently from renderer success");
  // HTTP side: tests/qa04-scene-file-identity.test.ts (symlink, hard link, forged channel). CLI side still open.
  it.todo("P1 Security: cross-channel/cross-episode requests and symlink/hardlink paths remain isolated in HTTP and CLI");
  // Needs a QA-only episode, real renders and a human; not automatable in CI.
  it.todo("P2 Evidence: capture real UI screenshots, MP4 outputs, hashes and command logs on a QA-only episode");
});
