import { partBesideSite, searchKey } from "@/lib/wrt/text";
import type { SiteOption } from "@/lib/wrt/events/form-options";
import type { PlantingAreaPin } from "@/lib/wrt/site-locations";
import type { AreaBoundary } from "@/lib/wrt/areas/geometry";
/** [longitude, latitude] */
export type LngLat = [number, number];

/** One clickable pin on the map: an area's pin from the areas table. */
export interface SitePin {
  slug: string;
  /** The part this pin marks, or null for the site as a whole. */
  partId: string | null;
  /** "Lake Hayes · Lake Hayes Pavilion", or just the site's name. */
  label: string;
  at: LngLat;
  /** Plants recorded here: the part's (or parts') totals, or the whole site's. */
  plants: number;
}

/** Plants and species recorded at each site ("slug") and part ("slug/part id"). */
export type PlantTotals = Record<
  string,
  {
    plants: number;
    species: number;
    /** The latest season planted (sites only), e.g. "Autumn 2025", and its place in planting order, for sorting. */
    last?: string | undefined;
    lastOrder?: number | undefined;
  }
>;

/** Each pin selects its named area, including at single-area sites. */
export function sitePins(
  sites: readonly {
    slug: string;
    name: string;
    parts: readonly { id: string; name: string }[];
  }[],
  areas: readonly Pick<
    PlantingAreaPin,
    "slug" | "site" | "wrt_number" | "lat" | "lng"
  >[],
  totals: Record<string, { plants: number }>,
): SitePin[] {
  const bySlug = new Map(sites.map((x) => [x.slug, x]));
  return areas.flatMap((a) => {
    const site = bySlug.get(a.site);
    if (!site || a.lat === null || a.lng === null) return [];
    const id = a.wrt_number ?? a.slug;
    const part = site.parts.find((p) => p.id === id);
    const plants = part
      ? (totals[`${a.site}/${id}`]?.plants ?? 0)
      : (totals[a.site]?.plants ?? 0);
    return [
      {
        slug: a.site,
        partId: part ? id : null,
        label:
          part && part.name !== site.name
            ? `${site.name} · ${partBesideSite(part.name, site.name)}`
            : site.name,
        at: [a.lng, a.lat] as LngLat,
        plants,
      },
    ];
  });
}

/** A site's pin for a part: its own if it has one, else the site's, else any of the site's pins. */
export function pinOf(
  pins: readonly SitePin[],
  siteSlug: string,
  partId: string | null = null,
): SitePin | undefined {
  const at = pins.filter((p) => p.slug === siteSlug);
  return (
    (partId && at.find((p) => p.partId === partId)) ||
    at.find((p) => p.partId === null) ||
    at[0]
  );
}

export function pinFor(
  pins: readonly SitePin[],
  siteSlug: string,
  partId: string | null = null,
): LngLat | null {
  return pinOf(pins, siteSlug, partId)?.at ?? null;
}

export type MappedBoundary = {
  site: string;
  part: string;
  boundary: AreaBoundary;
};

export function focusPoints(
  pins: readonly SitePin[],
  boundaries: readonly MappedBoundary[],
  site: string,
  part: string | null,
): LngLat[] {
  const pin = pins.find((p) => p.slug === site && p.partId === part);
  if (pin) return [pin.at];
  const siteBoundaries = boundaries.filter((b) => b.site === site);
  const boundary = siteBoundaries.find((b) => b.part === part);
  if (boundary) return boundary.boundary.coordinates[0];
  const fallback = pinFor(pins, site);
  return fallback
    ? [fallback]
    : siteBoundaries.flatMap((b) => b.boundary.coordinates[0]);
}

/** How far apart two points are, in km (flat-earth maths is fine at this scale). */
export function kmBetween(a: LngLat, b: LngLat): number {
  return Math.hypot(
    (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180) * 111.32,
    (b[1] - a[1]) * 110.57,
  );
}

export function kmToNearest(
  points: readonly LngLat[],
  at: LngLat,
): number | null {
  return points.length
    ? Math.min(...points.map((p) => kmBetween(at, p)))
    : null;
}

export function nearestPin(
  pins: readonly SitePin[],
  at: LngLat,
): { pin: SitePin; km: number } | null {
  let best: { pin: SitePin; km: number } | null = null;
  for (const pin of pins) {
    const km = kmBetween(at, pin.at);
    if (!best || km < best.km) best = { pin, km };
  }
  return best;
}

/**
 * A location added on the map and kept for this visit: a part of its site (`id`), or a site of its own (no `id`).
 * shortcut: page state only, so a reload loses them; new locations and sites can't be stored yet. Store them
 * (the areas and sites tables) once the server can, and these go.
 */
export interface KeptPlace {
  site: string;
  id: string | null;
  name: string;
  label: string;
  at: LngLat;
}

/** The sites with the kept places in them, each marked unsaved: new sites in A–Z order, then parts at their
 * site (a kept new site's too). */
export function withKept(
  sites: readonly SiteOption[],
  kept: readonly KeptPlace[],
): SiteOption[] {
  if (!kept.length) return sites as SiteOption[];
  const added = kept
    .filter((k) => !k.id)
    .map((k) => ({
      slug: k.site,
      name: k.name,
      keys: [searchKey(k.name)],
      parts: [],
      unsaved: true,
    }));
  const all = added.length
    ? [...sites, ...added].sort((a, b) => a.name.localeCompare(b.name))
    : sites;
  return all.map((x) => {
    const more = kept.filter((k) => k.site === x.slug && k.id);
    return more.length
      ? {
          ...x,
          parts: [
            ...x.parts,
            ...more.map((k) => ({
              id: k.id!,
              name: k.name,
              keys: [searchKey(k.name)],
              unsaved: true,
            })),
          ],
        }
      : x;
  });
}

export const keptPin = (k: KeptPlace): SitePin => ({
  slug: k.site,
  partId: k.id,
  label: k.label,
  at: k.at,
  plants: 0,
});
