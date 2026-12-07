/** Reviewed Wiki references, keyed to WRT names without merging contested taxa. */
import type { SpeciesSummary } from "./queries";

export interface SpeciesPhoto {
  src: string;
  attribution: string;
  sourceUrl?: string;
  licenseUrl?: string;
}

/** Rank recorded quantities; ties use botanical names. */
export function topPlantedSpecies(rows: readonly SpeciesSummary[]) {
  return rows
    .filter((row) => row.split.records > 0)
    .sort(
      (a, b) =>
        b.split.total - a.split.total ||
        a.item.scientificName.localeCompare(b.item.scientificName),
    );
}
