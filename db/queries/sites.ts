/** Sites and their areas. */
import { db } from "@/db/client";
import { currentUserId } from "./auth";
import {
  plantingAreaBoundarySchema,
  type CreateSiteInput,
  type EditSiteInput,
  type CreatePlantingAreaInput,
  type EditPlantingAreaInput,
} from "@/db/types";
import type { LngLat } from "@/lib/wrt/areas/planted-area";
import type { AreaBoundary } from "@/lib/wrt/areas/geometry";
import type { TablesUpdate } from "@/db/database.types";
import {
  areaPins,
  areaTotals,
  siteAreaSeasons,
  siteAreaSpecies,
  siteTotals,
} from "./views";

/** The register by lifecycle state, including sites without planting history. */
export async function listSites(state: "active" | "deactivated" = "active") {
  const query = (await db()).from("sites").select("slug, name").order("name");
  const { data } = await (
    state === "deactivated"
      ? query.not("deactivated_at", "is", null)
      : query.is("deactivated_at", null)
  ).throwOnError();
  return data;
}

export async function readSite(slug: string) {
  const { data } = await (
    await db()
  )
    .from("sites")
    .select("slug, name, description, deactivated_at, updated_at")
    .eq("slug", slug)
    .maybeSingle()
    .throwOnError();
  return data;
}

function readBoundary(value: unknown) {
  return plantingAreaBoundarySchema.safeParse(value).data ?? null;
}

function areaGeometry(values: EditPlantingAreaInput) {
  const { pin, boundary } = values;
  return {
    ...(pin === undefined
      ? {}
      : {
          lat: pin?.[1] ?? null,
          lng: pin?.[0] ?? null,
          pin_source_url: null,
          pin_checked_on: null,
          radius_m: null,
        }),
    ...(boundary === undefined ? {} : { boundary }),
  };
}

export async function createSite(values: CreateSiteInput) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  return (await db())
    .from("sites")
    .insert({
      slug: values.slug,
      name: values.name,
      description: values.description,
      created_at: timestamp,
      created_by: userId,
      updated_at: timestamp,
      updated_by: userId,
    })
    .select("slug")
    .single();
}

export async function updateSite(slug: string, values: EditSiteInput) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  return (await db())
    .from("sites")
    .update({
      name: values.name,
      description: values.description,
      updated_at: timestamp,
      updated_by: userId,
    })
    .eq("slug", slug)
    .select("slug")
    .single();
}

/** A site's active areas, by name: to list and edit them, and (by WRT number) to save a planting event against one. */
export async function listPlantingAreas(site: string) {
  const { data } = await (
    await db()
  )
    .from("areas")
    .select(
      "slug, site, name, description, updated_at, wrt_number, lat, lng, boundary",
    )
    .eq("site", site)
    .is("deactivated_at", null)
    .order("name")
    .throwOnError();
  return data.map(({ lat, lng, boundary, ...area }) => {
    const pin: LngLat | null = lat === null || lng === null ? null : [lng, lat];
    return { ...area, pin, boundary: readBoundary(boundary) };
  });
}

export async function readPlantingArea(site: string, slug: string) {
  const { data } = await (
    await db()
  )
    .from("areas")
    .select("slug, site, name, description, updated_at")
    .eq("site", site)
    .eq("slug", slug)
    .is("deactivated_at", null)
    .maybeSingle()
    .throwOnError();
  return data;
}

export async function createPlantingArea(
  site: string,
  values: CreatePlantingAreaInput,
) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  return (await db())
    .from("areas")
    .insert({
      slug: values.slug,
      name: values.name,
      description: values.description,
      site,
      ...areaGeometry(values),
      created_at: timestamp,
      created_by: userId,
      updated_at: timestamp,
      updated_by: userId,
    })
    .select("slug")
    .single();
}

export async function updatePlantingArea(
  site: string,
  slug: string,
  values: EditPlantingAreaInput,
) {
  return writePlantingArea(site, slug, {
    name: values.name,
    description: values.description,
    ...areaGeometry(values),
  });
}

export async function updatePlantingAreaBoundary(
  site: string,
  slug: string,
  boundary: AreaBoundary,
  editing: boolean,
) {
  return writePlantingArea(site, slug, { boundary }, editing);
}

async function writePlantingArea(
  site: string,
  slug: string,
  values: TablesUpdate<"areas">,
  editingBoundary?: boolean,
) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  const query = (await db())
    .from("areas")
    .update({
      ...values,
      updated_at: timestamp,
      updated_by: userId,
    })
    .eq("site", site)
    .eq("slug", slug);
  if (editingBoundary === true) query.not("boundary", "is", null);
  if (editingBoundary === false) query.is("boundary", null);
  return query.select("slug").single();
}

/** Every site with recorded plants, most first, or just the `limit` most planted. */
export async function listSiteTotals(limit?: number) {
  const query = siteTotals(await db());
  const { data } = await (
    limit === undefined ? query : query.limit(limit)
  ).throwOnError();
  return data;
}

/** Every area with its totals, or just one site's. */
export async function listPlantingAreaTotals(site?: string) {
  const query = areaTotals(await db());
  const { data } = await (site ? query.eq("site", site) : query).throwOnError();
  return data;
}

/** Every active area with its map geometry, or just one site's. */
export async function listPlantingAreaPins(site?: string) {
  const query = areaPins(await db());
  const { data } = await (site ? query.eq("site", site) : query).throwOnError();
  return data.map((area) => ({
    ...area,
    boundary: readBoundary(area.boundary),
  }));
}

/** Preserve the site key and every historical association. */
export async function deactivateSite(slug: string) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  return (await db())
    .from("sites")
    .update({
      deactivated_at: timestamp,
      deactivated_by: userId,
      updated_at: timestamp,
      updated_by: userId,
    })
    .eq("slug", slug)
    .select("slug")
    .single();
}

/** A site's `limit` most planted species, or one area's (by WRT number). */
export async function listSiteSpecies(
  site: string,
  wrtNumber: string | null,
  limit: number,
) {
  const query = siteAreaSpecies(await db())
    .eq("site", site)
    .lte("rank", limit);
  const { data } = await (
    wrtNumber ? query.eq("wrt_number", wrtNumber) : query.is("area", null)
  ).throwOnError();
  return data;
}

/** A site's `limit` most recent seasons with plants, or one area's (by WRT number), newest first. */
export async function listSiteSeasons(
  site: string,
  wrtNumber: string | null,
  limit: number,
) {
  const query = siteAreaSeasons(await db())
    .eq("site", site)
    .gt("plants", 0)
    .limit(limit);
  const { data } = await (
    wrtNumber ? query.eq("wrt_number", wrtNumber) : query.is("area", null)
  ).throwOnError();
  return data;
}

/** Each of a site's areas with plants in a season: a row per area and season, for counting the sites planted each season. */
export async function listPlantingAreaSeasons(site: string) {
  const { data } = await siteAreaSeasons(await db())
    .eq("site", site)
    .not("area", "is", null)
    .gt("plants", 0)
    .throwOnError();
  return data;
}
