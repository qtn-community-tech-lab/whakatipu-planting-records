/**
 * Planting events: new plantings recorded in the app, one polygon each.
 *
 * WHY THIS IS SEPARATE FROM PlantingRecord (lib/wrt/types.ts)
 * The historical ledger is one row per species × site × season, transformed
 * from WRT's spreadsheets, with two seasons a year (Autumn/Spring) and no dates
 * or shapes. A planting event is captured at the time: a real date, a drawn
 * area, and four possible seasons. The two are deliberately kept apart until
 * WRT decides how Summer and Winter plantings roll up into the Autumn/Spring
 * reporting. Until then events are NOT added to any historical total.
 */
import type * as GeoJSON from "geojson";
import type {
  PlantingEventSublocation,
  PlantingEventSubmitResult,
} from "@/db/types";

/** All four seasons. The historical SeasonName ("Autumn" | "Spring") is unchanged. */
export const EVENT_SEASONS = ["Summer", "Autumn", "Winter", "Spring"] as const;
export type EventSeason = (typeof EVENT_SEASONS)[number];

/** One species line on an event. */
export interface EventSpecies {
  /** Species.id from the species register (join key; never shown to readers). */
  speciesId: string;
  /** Plants of this species planted at the event. Whole number, > 0. */
  quantity: number;
  /** Which drawn area they went into (the planting event page's area id), when the event has areas. */
  area?: number | undefined;
}

/** What the form submits, and what create/update accept. */
export interface PlantingEventInput {
  /** The site's slug, e.g. "lake-hayes". */
  siteSlug: string;
  /** The part of that site (its WRT number, or its area's slug when it has none), or null for the site as a whole. */
  partId: string | null;
  /** A named area to create at this site before saving the event. */
  newSublocation?: PlantingEventSublocation | undefined;
  /** Planting date, ISO "YYYY-MM-DD" (a calendar day, no time zone). */
  plantedOn: string;
  contextSeason?: string | undefined;
  /** Suggested from plantedOn (see season.ts) but the user can override it. */
  season: EventSeason;
  /** The year the season belongs to (December counts toward the next year's Summer). */
  seasonYear: number;
  /**
   * At most one polygon per event, WGS84 longitude/latitude. Overlaps with
   * other events are allowed. Null until the map PR adds drawing.
   */
  polygon: GeoJSON.Polygon | null;
  species: EventSpecies[];
  notes: string | null;
}

export type SavePlantingEvent = (
  input: PlantingEventInput,
  savedPlantingEvent?: number,
  savedSublocation?: string,
) => Promise<PlantingEventSubmitResult>;

/** A stored event. */
export interface PlantingEvent extends PlantingEventInput {
  /** UUID, generated on create. */
  id: string;
  /**
   * Always null for now: photo upload is disabled until Supabase Storage is
   * connected. Kept in the shape so the Supabase store and the CSV export
   * do not need to change when it arrives.
   */
  photoUrl: string | null;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}
