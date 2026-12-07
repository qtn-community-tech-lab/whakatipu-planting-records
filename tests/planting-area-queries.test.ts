import { createClient } from "@supabase/supabase-js";
import { beforeEach, expect, it, vi } from "vitest";
import type { Database } from "@/db/types";
import { boundaryFromCorners } from "@/lib/wrt/areas/geometry";

const mocks = vi.hoisted(() => ({ db: vi.fn() }));
vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/db/queries/auth", () => ({
  currentUserId: async () => "current-app-user",
}));
import {
  createSite,
  updateSite,
  createPlantingArea,
  updatePlantingArea,
  updatePlantingAreaBoundary,
  listPlantingAreas,
  readPlantingArea,
} from "@/db/queries/sites";

const fetch = vi.fn<typeof globalThis.fetch>();
beforeEach(() => {
  fetch.mockReset();
  mocks.db.mockResolvedValue(
    createClient<Database>("https://example.supabase.co", "test-key", {
      auth: { persistSession: false },
      global: { fetch },
    }),
  );
});

function request() {
  const [input, options] = fetch.mock.calls[0]!;
  return {
    url: new URL(String(input)),
    options,
    body: options?.body ? JSON.parse(String(options.body)) : undefined,
  };
}

it("creates within the supplied parent without writing unrelated metadata", async () => {
  fetch.mockResolvedValue(new Response(JSON.stringify({ slug: "east-bank" })));
  await createPlantingArea("reserve", {
    slug: "east-bank",
    name: "East",
    description: "",
    site: "other",
    lat: -45,
  } as Parameters<typeof createPlantingArea>[1]);
  const { url, options, body } = request();
  expect(url.pathname).toBe("/rest/v1/areas");
  expect(url.searchParams.get("select")).toBe("slug");
  expect(options?.method).toBe("POST");
  expect(body).toEqual({
    slug: "east-bank",
    site: "reserve",
    name: "East",
    description: "",
    created_at: expect.any(String),
    created_by: "current-app-user",
    updated_at: expect.any(String),
    updated_by: "current-app-user",
  });
});

it("constrains updates to both fixed identifiers and changes only name and description", async () => {
  fetch.mockResolvedValue(new Response(JSON.stringify({ slug: "east-bank" })));
  await updatePlantingArea("reserve", "east-bank", {
    name: "Corrected",
    description: "",
    slug: "replacement",
    site: "other",
    wrt_number: "9A",
    lat: -45,
  } as Parameters<typeof updatePlantingArea>[2]);
  const { url, options, body } = request();
  expect(options?.method).toBe("PATCH");
  expect(url.searchParams.get("site")).toBe("eq.reserve");
  expect(url.searchParams.get("slug")).toBe("eq.east-bank");
  expect(url.searchParams.has("deactivated_at")).toBe(false);
  expect(body).toEqual({
    name: "Corrected",
    description: "",
    updated_at: expect.any(String),
    updated_by: "current-app-user",
  });
});

it("clears a pin and its source while saving a boundary on the same area", async () => {
  fetch.mockResolvedValue(new Response(JSON.stringify({ slug: "east-bank" })));
  const boundary = {
    type: "Polygon",
    coordinates: [
      [
        [168, -45],
        [168.01, -45],
        [168.01, -44.99],
        [168, -45],
      ],
    ],
  } as const;
  await updatePlantingArea("reserve", "east-bank", {
    name: "East",
    description: "",
    pin: null,
    boundary: {
      type: boundary.type,
      coordinates: [boundary.coordinates[0].map(([lng, lat]) => [lng, lat])],
    },
  });
  expect(request().body).toEqual({
    name: "East",
    description: "",
    lat: null,
    lng: null,
    radius_m: null,
    pin_source_url: null,
    pin_checked_on: null,
    boundary,
    updated_at: expect.any(String),
    updated_by: "current-app-user",
  });
});

it.each([false, true])(
  "writes the boundary only when its current presence matches editing=%s",
  async (editing) => {
    fetch.mockResolvedValue(
      new Response(JSON.stringify({ slug: "east-bank" })),
    );
    const boundary = boundaryFromCorners([
      [168, -45],
      [168.01, -45],
      [168.01, -44.99],
    ]);
    await updatePlantingAreaBoundary("reserve", "east-bank", boundary, editing);
    const { url, body } = request();
    expect(url.searchParams.get("site")).toBe("eq.reserve");
    expect(url.searchParams.get("slug")).toBe("eq.east-bank");
    expect(url.searchParams.get("boundary")).toBe(
      editing ? "not.is.null" : "is.null",
    );
    expect(body).toEqual({
      boundary,
      updated_at: expect.any(String),
      updated_by: "current-app-user",
    });
  },
);

it("lists active areas directly from the register in name order", async () => {
  fetch.mockResolvedValue(new Response(JSON.stringify([])));
  expect(await listPlantingAreas("reserve")).toEqual([]);
  const { url } = request();
  expect(url.pathname).toBe("/rest/v1/areas");
  expect(url.searchParams.get("site")).toBe("eq.reserve");
  expect(url.searchParams.get("deactivated_at")).toBe("is.null");
  expect(url.searchParams.get("order")).toBe("name.asc");
});

it("reads an area under its parent and permits expected absence", async () => {
  fetch.mockResolvedValue(new Response(JSON.stringify([])));
  expect(await readPlantingArea("other", "east-bank")).toBeNull();
  const { url } = request();
  expect(url.searchParams.get("site")).toBe("eq.other");
  expect(url.searchParams.get("slug")).toBe("eq.east-bank");
});

it("writes only site columns when passed a complete create submission", async () => {
  fetch.mockResolvedValue(new Response(JSON.stringify({ slug: "reserve" })));
  const values = {
    slug: "reserve",
    name: "Reserve",
    description: "",
    areas: [
      { slug: "east-bank", name: "East", description: "", existing: false },
    ],
  };
  await createSite(values);
  expect(request().body).toEqual({
    slug: "reserve",
    name: "Reserve",
    description: "",
    created_at: expect.any(String),
    created_by: "current-app-user",
    updated_at: expect.any(String),
    updated_by: "current-app-user",
  });
});

it("writes only site columns when passed a complete edit submission", async () => {
  fetch.mockResolvedValue(new Response(JSON.stringify({ slug: "reserve" })));
  const values = { name: "Reserve", description: "", areas: [] };
  await updateSite("reserve", values);
  expect(request().body).toEqual({
    name: "Reserve",
    description: "",
    updated_at: expect.any(String),
    updated_by: "current-app-user",
  });
});
