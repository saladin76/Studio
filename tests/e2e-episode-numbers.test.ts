/**
 * D272 (src/plan/buildGuard.ts) refuses the default plan for an episode that has a storyboard registered in
 * templates/approvals.json (folder ending in its number, same channel). The e2e journeys build exactly that default plan,
 * so their episode numbers must stay clear of every registered storyboard in every channel; otherwise CI e2e fails
 * (it did from PR #415 on: the fixture was 001 and «بالإسلام-001» / «زبدة-الكتب-001» are real storyboards). The fix
 * is on the fixture's side; the guard keeps applying to every real episode.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { episodeStoryboard } from "../src/plan/buildGuard";
import { loadApprovals } from "../src/plan/templateApproval";
import { CASES, E2E_EPISODE } from "./e2e/channels";

const repo = path.resolve(__dirname, "..");
const uiNumbers = () => {
  const src = readFileSync(path.join(repo, "tests/e2e/ui/studio-journey.mjs"), "utf8");
  return [...src.matchAll(/^const EP2? = "(\d{3})"/gm)].map((m) => m[1]!);
};

describe("e2e episode numbers stay clear of registered storyboards (D272)", () => {
  it("the API journeys and the page journey use numbers with no storyboard in any channel", () => {
    const numbers = [E2E_EPISODE, ...uiNumbers()];
    expect(uiNumbers()).toHaveLength(2);
    const a = loadApprovals();
    for (const channel of Object.keys(CASES))
      for (const n of numbers) expect(episodeStoryboard(a, channel, n), `${channel} ${n}`).toBeNull();
  });

  it("the guard itself still sees the real storyboarded episodes", () => {
    const a = loadApprovals();
    expect(episodeStoryboard(a, "balislam", "001")?.folder).toBe("بالإسلام-001");
    expect(episodeStoryboard(a, "zubdat-alkutub", "001")?.folder).toBe("زبدة-الكتب-001");
  });

  it("the fixtures' scripts carry the same number", () => {
    for (const channel of Object.keys(CASES)) {
      const s = readFileSync(path.join(repo, "tests/fixtures/e2e", channel, "script.md"), "utf8");
      expect(/^episode: "(\d{3})"$/m.exec(s)?.[1], channel).toBe(E2E_EPISODE);
    }
  });
});
