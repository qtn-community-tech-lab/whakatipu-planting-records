/** Species: the register and one species page. */
import { db } from "@/db/client";
import { currentUserId } from "./auth";
import type { Species } from "@/lib/wrt/types";
import { lines, speciesTotals } from "./views";
import type { SpeciesInput } from "@/db/types";

/** The register, A to Z, history or not. Deactivated species are left out. */
export async function listSpecies() {
  const { data } = await (
    await db()
  )
    .from("species")
    .select(
      "slug, scientific_name, common_name, maori_name, status, threatened, photos",
    )
    .is("deactivated_at", null)
    .order("scientific_name")
    .throwOnError();
  return data.map((species) => ({
    ...species,
    photos: species.photos as unknown as Species["photos"],
  }));
}

/** Active species for new planting lines, including entries with no history. */
export async function listSpeciesForPlanting() {
  const { data } = await (
    await db()
  )
    .from("species")
    .select(
      "slug, register_code, scientific_name, suggested_spelling, common_name, maori_name",
    )
    .is("deactivated_at", null)
    .order("scientific_name")
    .throwOnError();
  return data;
}

/** Species with planting history, most recorded first. */
export async function listSpeciesTotals() {
  const { data } = await speciesTotals(await db()).throwOnError();
  return data;
}

/** One species page: the species, its totals and every line it appears on. Null when there is no such species. */
export async function readSpecies(slug: string) {
  const client = await db();
  const [species, totals, history] = await Promise.all([
    client
      .from("species")
      .select(
        "slug, register_code, scientific_name, suggested_spelling, common_name, maori_name, status, over_5m, threatened, contested_group, register_note, maori_name_alternatives, summary, look_for, sources, checked_at, photos, deactivated_at",
      )
      .eq("slug", slug)
      .maybeSingle()
      .throwOnError(),
    speciesTotals(client).eq("species", slug).maybeSingle().throwOnError(),
    // Unpaged: the largest species has 279 lines. Page it like findPlantingLines if one passes 1,000.
    lines(client).eq("species", slug).throwOnError(),
  ]);
  if (!species.data) return null;
  return { species: species.data, totals: totals.data, history: history.data };
}

/** The editor reads the row directly, without fetching planting history. */
export async function readSpeciesForEdit(slug: string) {
  const { data } = await (
    await db()
  )
    .from("species")
    .select(
      "slug, scientific_name, suggested_spelling, common_name, maori_name, maori_name_alternatives, summary, look_for, over_5m, threatened, needs_decision, contested_group, photos, updated_at",
    )
    .eq("slug", slug)
    .is("deactivated_at", null)
    .maybeSingle()
    .throwOnError();
  return data;
}

export async function createSpecies(values: SpeciesInput) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  return (await db())
    .from("species")
    .insert({
      ...values,
      status: "core",
      needs_decision: false,
      created_at: timestamp,
      created_by: userId,
      updated_at: timestamp,
      updated_by: userId,
    })
    .select("slug")
    .single();
}

/** Preserve the existing slug and decision flag. */
export async function updateSpecies(slug: string, values: SpeciesInput) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  const { needs_decision, ...editable } = values;
  void needs_decision; // This flag is managed outside the species editor.
  return (await db())
    .from("species")
    .update({ ...editable, slug, updated_at: timestamp, updated_by: userId })
    .eq("slug", slug)
    .select("slug")
    .single();
}

/** Deactivate the species without changing its key or any planting line. */
export async function deactivateSpecies(slug: string) {
  const userId = await currentUserId();
  const timestamp = new Date().toISOString();
  return (await db())
    .from("species")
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
