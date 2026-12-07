import { describe, expect, it } from "vitest";
import { q, repo } from "./helpers";

describe("recorded threatened status", () => {
  it("lists species marked threatened with their recorded plants", async () => {
    const { threatened } = await q.dataQuality();
    expect(threatened.map((r) => r.item.displayName).sort()).toEqual([
      "Kānuka",
      "Kōwhai",
      "Mānuka",
    ]);
    expect(
      threatened.find((r) => r.item.displayName === "Mānuka")?.split.total,
    ).toBeGreaterThan(0);
  });

  it("does not show the '#' marker inside alias spellings", async () => {
    const species = await repo.listSpecies();
    expect(
      species.flatMap((s) => s.aliases).filter((a) => a.startsWith("#")),
    ).toEqual([]);
  });
});
