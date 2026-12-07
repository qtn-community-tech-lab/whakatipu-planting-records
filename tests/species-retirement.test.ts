import { describe, expect, it } from "vitest";
import { repo } from "./helpers";
import { createQueries } from "@/lib/wrt/queries";

const deactivatedAt = "2026-11-09T00:00:00.000Z";
const slug = "leptospermum-scoparium";

const deactivatedRepo = {
  ...repo,
  listSpecies: async () =>
    (await repo.listSpecies()).map((species) =>
      species.slug === slug ? { ...species, deactivatedAt } : species,
    ),
};

describe("deactivated species history", () => {
  const active = createQueries(repo);
  const deactivated = createQueries(deactivatedRepo);

  it("keeps the species identity, records, quantities and review splits", async () => {
    const before = (await active.species(slug))!;
    const after = (await deactivated.species(slug))!;
    expect(after.species).toEqual({
      ...before.species,
      deactivatedAt: deactivatedAt,
    });
    expect(after.split).toEqual(before.split);
    expect(after.seasons).toEqual(before.seasons);
    expect(after.years).toEqual(before.years);
    expect(after.records.map((r) => r.record)).toEqual(
      before.records.map((r) => r.record),
    );
    expect(after.records.every((r) => r.species.id === before.species.id)).toBe(
      true,
    );
  });

  it("leaves overview, site and season totals unchanged", async () => {
    expect((await deactivated.overview()).split).toEqual(
      (await active.overview()).split,
    );
    const detail = (await active.species(slug))!;
    for (const { item } of detail.places) {
      expect((await deactivated.place(item.slug))!.split).toEqual(
        (await active.place(item.slug))!.split,
      );
    }
    for (const { season } of detail.seasons) {
      expect((await deactivated.season(season.slug))!.split).toEqual(
        (await active.season(season.slug))!.split,
      );
    }
  });

  it("keeps deactivated species in historical filters and rankings", async () => {
    const before = await active.records({ species: slug });
    const after = await deactivated.records({ species: slug });
    expect(after.split).toEqual(before.split);
    expect(after.rows.map((r) => r.record)).toEqual(
      before.rows.map((r) => r.record),
    );
    expect(
      (await deactivated.lookups()).species.some((s) => s.slug === slug),
    ).toBe(true);
    expect(
      (await deactivated.speciesList()).map((r) => [r.item.id, r.split]),
    ).toEqual((await active.speciesList()).map((r) => [r.item.id, r.split]));
  });
});
