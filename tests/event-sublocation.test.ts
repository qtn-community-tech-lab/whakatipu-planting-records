import { beforeEach, expect, it, vi } from "vitest";
import { INPUT_LIMITS } from "@/lib/forms/limits";
import { boundaryFromCorners } from "@/lib/wrt/areas/geometry";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  options: vi.fn(),
  createArea: vi.fn(),
  readArea: vi.fn(),
  readSeason: vi.fn(),
  createEvent: vi.fn(),
  readEvent: vi.fn(),
  createLines: vi.fn(),
  species: vi.fn(),
}));
vi.mock("@/db/queries/auth", () => ({
  requireAuthenticated: mocks.authenticate,
}));
vi.mock("@/lib/wrt/events/form-options", () => ({
  eventFormOptions: mocks.options,
}));
vi.mock("@/db/queries/sites", () => ({
  createPlantingArea: mocks.createArea,
  readPlantingArea: mocks.readArea,
}));
vi.mock("@/db/queries/plantings", () => ({
  createPlantingEvent: mocks.createEvent,
  createPlantingLines: mocks.createLines,
  readPlantingEvent: mocks.readEvent,
  readSeason: mocks.readSeason,
}));
vi.mock("@/db/queries/species", () => ({
  listSpeciesForPlanting: mocks.species,
}));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), revalidatePath: vi.fn() }));

import { savePlantingEvent } from "@/app/events/new/actions";

const site = "qldc-tohu";
const sublocation = {
  name: "School field",
  pin: [168.7, -45],
  boundary: boundaryFromCorners([
    [168.7, -45],
    [168.71, -45],
    [168.71, -44.99],
  ]),
};
const input = {
  siteSlug: site,
  partId: null,
  newSublocation: sublocation,
  plantedOn: "2025-11-12",
  season: "Spring",
  seasonYear: 2025,
  notes: null,
  polygon: null,
  species: [{ speciesId: "kohia", quantity: 12 }],
};
const area = { slug: "school-field" };
const season = { id: 19, slug: "spring-2025" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.options.mockResolvedValue({
    sites: [{ slug: site, parts: [{ id: "existing-area" }] }],
    species: [{ id: "kohia" }],
  });
  mocks.createArea.mockResolvedValue({ data: area, error: null });
  mocks.readArea.mockResolvedValue(area);
  mocks.readSeason.mockResolvedValue(season);
  mocks.species.mockResolvedValue([{ slug: "kohia", register_code: null }]);
  mocks.createEvent.mockResolvedValue({ data: { id: 123 }, error: null });
  mocks.readEvent.mockResolvedValue({ areas: area, seasons: season });
  mocks.createLines.mockResolvedValue({ error: null });
});

it("saves the named pin and boundary, then records the plants at the returned area", async () => {
  expect(await savePlantingEvent(input)).toEqual({
    savedSublocation: area.slug,
    savedPlantingEvent: 123,
  });
  expect(mocks.createArea).toHaveBeenCalledExactlyOnceWith(site, {
    ...sublocation,
    description: "",
    slug: expect.stringMatching(/^sublocation-/),
  });
  expect(mocks.createEvent).toHaveBeenCalledExactlyOnceWith({
    area: area.slug,
    season: season.id,
    planted_on: input.plantedOn,
    notes: "",
  });
  expect(mocks.createLines).toHaveBeenCalledExactlyOnceWith(123, [
    { species: "kohia", quantity: 12 },
  ]);
});

it("accepts a pin-only sublocation with a name at the input limit", async () => {
  const name = "ā".repeat(INPUT_LIMITS.shortText);
  expect(
    await savePlantingEvent({
      ...input,
      newSublocation: { ...sublocation, boundary: null, name },
    }),
  ).toHaveProperty("savedPlantingEvent", 123);
  const values = mocks.createArea.mock.calls[0]![1];
  expect(values.name).toBe(name);
  expect(values.boundary).toBeNull();
  expect(values.slug.length).toBeLessThanOrEqual(INPUT_LIMITS.identifier);
});

it.each([
  [{ name: "" }, "newSublocation.name"],
  [{ name: "a".repeat(INPUT_LIMITS.shortText + 1) }, "newSublocation.name"],
  [{ pin: [200, -45] }, "newSublocation.pin"],
  [
    {
      boundary: boundaryFromCorners([
        [0, 0],
        [1, 1],
        [2, 2],
      ]),
    },
    "newSublocation.boundary",
  ],
])("rejects invalid sublocation values before writing", async (over, path) => {
  expect(
    await savePlantingEvent({
      ...input,
      newSublocation: { ...sublocation, ...over },
    }),
  ).toHaveProperty("issues.0.path", path);
  expect(mocks.createArea).not.toHaveBeenCalled();
  expect(mocks.createEvent).not.toHaveBeenCalled();
});

it("checks access before writing the sublocation", async () => {
  const denied = new Error("Authentication required");
  mocks.authenticate.mockRejectedValueOnce(denied);
  await expect(savePlantingEvent(input)).rejects.toBe(denied);
  expect(mocks.createArea).not.toHaveBeenCalled();
});

it("resumes a partial save without creating the area or event twice", async () => {
  mocks.createEvent.mockResolvedValueOnce({ error: { code: "XX000" } });
  mocks.createLines.mockResolvedValueOnce({ error: { code: "XX000" } });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const partiallySaved = await savePlantingEvent(input);
    expect(partiallySaved).toMatchObject({
      savedSublocation: area.slug,
      error: expect.any(String),
    });
    const missingLines = await savePlantingEvent(
      input,
      undefined,
      partiallySaved.savedSublocation,
    );
    expect(missingLines).toMatchObject({
      savedPlantingEvent: 123,
      error: expect.any(String),
    });
    expect(
      await savePlantingEvent(
        input,
        missingLines.savedPlantingEvent,
        missingLines.savedSublocation,
      ),
    ).toEqual({
      savedSublocation: area.slug,
      savedPlantingEvent: 123,
    });
    expect(mocks.createArea).toHaveBeenCalledOnce();
    expect(mocks.createEvent).toHaveBeenCalledTimes(2);
    expect(mocks.createLines).toHaveBeenCalledTimes(2);
  } finally {
    log.mockRestore();
  }
});
