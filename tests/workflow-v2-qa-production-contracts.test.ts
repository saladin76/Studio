/**
 * Studio V2 QA-04 — PRODUCTION E2E contracts.
 *
 * Audit of 6 Dec 2026, narrowed after the independent review of 7 Dec. Each of the 17 contracts is:
 *  - COVERED / PARTIAL: `proven` says exactly what the cited executable tests demonstrate, no more; for PARTIAL, `open`
 *    names what they do not, and that remainder is an it.todo below (never claimed);
 *  - SUPERSEDED by a newer owner decision (kept with the decision, never re-imposed);
 *  - still TODO: no isolated real adapter yet (browser UI, a QA-only episode, the Windows worker), kept as it.todo.
 * The "citation" tests below are an index-integrity check, not runtime evidence: they fail if a cited test is renamed,
 * removed, skipped or turned into a todo. The evidence is the cited test itself, run by the gate.
 * Do not mock the actual entrypoint under test when converting a TODO.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repo = path.resolve(import.meta.dirname, "..");
type Cite = [file: string, testName: string];
type Contract = { contract: string; status: "covered" | "partial"; proven: string; by: Cite[]; open?: string };

const CONTRACTS: Contract[] = [
  { contract: "P0 Backend: unauthenticated and forged owner command cannot start render, spend TTS credits or modify files",
    status: "covered",
    proven: "every write route answers 403 to a foreign Host, a missing Origin/Sec-Fetch-Site or a non-loopback socket; a cross-site page cannot submit a scene or start its render and the ledger history is unchanged",
    by: [["tests/studio-security-routes.test.ts", "every route × every write method: 403"],
      ["tests/qa04-scene-file-identity.test.ts", "C1: a page of another site cannot submit or approve"]] },
  { contract: "P0 Backend: reject forged actor, role, evidence, SHA, paths, CSRF and stale browser decisions",
    status: "partial",
    proven: "forged by/role/file/path/channel fields in a real HTTP submit are ignored (event by 'owner', hash of the server's own preview, no forged string in the signed ledger); duplicate ids, a source hash that differs and a review without a reviewer are refused by the domain",
    by: [["tests/qa04-scene-file-identity.test.ts", "forged actor, path and channel fields are not obeyed"],
      ["tests/studio-scene-production.test.ts", "rejects bad identifiers, hashes, forged media reviews"]],
    open: "a stale browser tab replaying an old decision is not exercised here end to end (repeat submit of the same bytes: PR #466)" },
  { contract: "P0 Backend: script/Storyboard writers invalidate dependent scene approvals under the shared production writer lock",
    status: "partial",
    proven: "a script edit re-opens script, storyboard, assembly and Master only, unaffected scenes keep their approval; after preparation a scene edit writes one signed system event",
    by: [["tests/studio-scene-production.test.ts", "a script edit re-opens script, storyboard, assembly and Master only"],
      ["tests/after-preparation.test.ts", "after it a scene edit writes one signed system event and never locks step"]],
    open: "that the script/storyboard writer and the ledger writer serialise on one shared lock is not shown (locks are per resource)" },
  { contract: "P0 Render: speculative assets for future scenes do not allow final video production or approval",
    status: "partial",
    proven: "the assembly is refused until every scene is approved (and names the ones left)",
    by: [["tests/scenes-any-order.test.tsx", "the assembly waits for ALL scenes"]],
    open: "a render produced before its scene's approval is not shown to be refused by the worker or the Master render" },
  { contract: "P0 Master: assembly accepts only current approval events of all real scene MP4 files",
    status: "partial",
    proven: "the assembly needs every scene approved on the domain ledger",
    by: [["tests/scenes-any-order.test.tsx", "the assembly waits for ALL scenes"]],
    open: "per-MP4 provenance: that the files actually joined are the approved scene bytes is not shown" },
  { contract: "P0 Master: full-episode 1x viewing and exact produced Master byte approval remain separate gates",
    status: "partial",
    proven: "exact-byte Master approval: Master needs the current assembly, is approved on its own hash only, and an approved Master is not a publish permission; any scene change drops all three",
    by: [["tests/studio-scene-production.test.ts", "assembly, Master and publishing are three separate human decisions on exact bytes"]],
    open: "the 1x-viewing half is NOT enforced: D223 (25 Nov) made assembly and Master one click without a 1x condition, and approveAssembly/approveFinalMaster do not check watchedFullEpisodeAt1x; a separate viewing receipt is an owner decision (D106 freeze), not implemented" },
  { contract: "P0 Publish: uploader receives only the frozen exact approved Master and no changed/restored file",
    status: "partial",
    proven: "the Drive handoff refuses bytes that differ from the ledger's approved Master and writes nothing",
    by: [["tests/publish-drive-handoff.test.ts", "refuses bytes that differ from the ledger's approved Master and writes nothing"]],
    open: "upload is manual (D53); a file restored or replaced after the copy, and the uploader's side, are not covered" },
];

/** Contracts a newer owner decision replaced; the old rule must not be re-imposed. */
const SUPERSEDED: { contract: string; decision: string; by: Cite }[] = [
  { contract: "P0 Render: next final scene is refused at worker execution, even if it was enqueued earlier",
    decision: "D145 (15 Nov): every scene is independent, in any order; there is no 'next' scene to refuse",
    by: ["tests/scenes-any-order.test.tsx", "the server holds no order between scenes"] },
  { contract: "P1 Audio: real human recitation provenance and rights are verified without TTS substitution",
    decision: "D237 (27 Nov): the Quran is written on screen only; no recitation is uploaded, fetched or generated",
    by: ["tests/d237-verse-without-recitation.test.ts", "مشهد آية بلا تلاوة"] },
];

/** A cited test must be a live `it(`/`test(` title (not skip/todo/only, not a comment) in a file without a skipped suite. */
const citationProblem = (source: string, name: string): string | null => {
  const lines = source.split("\n").filter((l) => l.includes(name));
  if (!lines.length) return "not found";
  if (/\bdescribe\.skip\(|\bxdescribe\(/.test(source)) return "file has a skipped suite";
  if (!lines.some((l) => /(^|[^.\w])(it|test)\(\s*[`"']/.test(l))) return "not a live test title (skipped, todo or only text)";
  return null;
};

describe("QA-04 production contracts — citation index (integrity, not runtime evidence)", () => {
  for (const c of [...CONTRACTS.flatMap((x) => x.by.map((b) => [x.contract, ...b])), ...SUPERSEDED.map((s) => [s.contract, ...s.by])])
    it(`cited test is live — ${c[0]} ← ${c[1]}`, () => {
      expect(citationProblem(readFileSync(path.join(repo, c[1]!), "utf8"), c[2]!)).toBeNull();
    });
  it("every partial contract states what stays open", () => {
    for (const c of CONTRACTS) if (c.status === "partial") expect(c.open, c.contract).toBeTruthy();
  });
  it("the index check itself refuses a skipped, todo or missing citation", () => {
    expect(citationProblem(`it("real one", () => {});`, "real one")).toBeNull();
    expect(citationProblem(`it.skip("real one", () => {});`, "real one")).not.toBeNull();
    expect(citationProblem(`it.todo("real one");`, "real one")).not.toBeNull();
    expect(citationProblem(`describe.skip("x", () => { it("real one", () => {}); });`, "real one")).not.toBeNull();
    expect(citationProblem(`// real one\nit("other", () => {});`, "real one")).not.toBeNull();
  });
});

describe("QA-04 pending integration acceptance — real entrypoints only", () => {
  // The open halves of the PARTIAL contracts above (not claimed as covered):
  // d232-studio-import shows the Mac refusing what it did not send, a changed scene and a superseded send — that is at
  // import on the Mac, not revalidation when the worker executes a restarted, recovered or retried job.
  it.todo("P0 Render: restarted, recovered and retried jobs revalidate fresh scene approval at execution");
  it.todo("P0 Render: a render made before its scene's approval is refused by the worker and the Master render");
  it.todo("P0 Master: the assembly joins exactly the approved scene MP4 bytes (per-file provenance)");
  it.todo("P0 Publish: a file restored or replaced after the Drive copy never reaches the uploader");
  it.todo("P0 Backend: a stale browser tab replaying an old decision is refused end to end");
  it.todo("P0 Backend: script/storyboard writer and ledger writer share one production writer lock");

  // Partly covered: Studio temp files on failure/parallel gates (tests/studio-temp-lifecycle.test.ts) and worker retry
  // history (tests/render-worker-*); an actual Remotion scene cancel on the Windows worker is not isolated yet.
  it.todo("P1 Render: cancel, failure and retry of an actual Remotion scene leave no foreign or leaked temp files");
  // There is no single episode lock by design: the scene ledger, plan, voice and preview index each have their own
  // (src/io/processLock.ts). Concurrent decisions on the ledger: tests/resubmit-keeps-approval-server.test.ts (fix PR).
  it.todo("P1 Render: concurrent Node writer/queue/HTTP paths use the SAME episode artifact lock");
  // Browser-only (needs the e2e UI harness in a running browser).
  it.todo("P1 UI: new MP4 version refreshes preview, drops stale fingerprint and prevents old approval");
  it.todo("P1 UI: invalidation after approval updates status and timestamp notes in the running browser");
  // Owner decision pending, not a test gap: D223 removed 1x-viewing tracking for the assembly and Master (one click;
  // approveAssembly/approveFinalMaster do not check watchedFullEpisodeAt1x); a scene keeps «شاهدته كاملًا بصوته».
  // A separate viewing receipt would be a new feature under the D106 freeze. Not implemented.
  it.todo("P1 UI: capture real 1x audiovisual owner-view receipt independently from renderer success");
  // HTTP side: tests/qa04-scene-file-identity.test.ts (symlink, hard link, forged channel). CLI side still open.
  it.todo("P1 Security: cross-channel/cross-episode requests and symlink/hardlink paths remain isolated in HTTP and CLI");
  // Needs a QA-only episode, real renders and a human; not automatable in CI.
  it.todo("P2 Evidence: capture real UI screenshots, MP4 outputs, hashes and command logs on a QA-only episode");
});
