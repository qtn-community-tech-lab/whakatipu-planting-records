import type { Metadata } from "next";
import { revalidatePath, updateTag } from "next/cache";
import { isAuthenticated, requireAuthenticated } from "@/db/queries/auth";
import { createSpecies } from "@/db/queries/species";
import { SUPABASE_TAG } from "@/db/cache";
import { SpeciesForm } from "@/components/wrt/species/SpeciesForm";
import {
  speciesSchema,
  type SpeciesInput,
  type SpeciesSubmitResult,
} from "@/db/types";
import { PageHead } from "@/components/wrt/shared/page";

export const metadata: Metadata = { title: "Create species" };

export default async function NewSpeciesPage() {
  await requireAuthenticated("/species/new");

  async function onSubmit(input: SpeciesInput): Promise<SpeciesSubmitResult> {
    "use server";
    if (!(await isAuthenticated()))
      return { error: "Sign in to create species." };
    const parsed = speciesSchema.safeParse(input);
    if (!parsed.success)
      return {
        issues: parsed.error.issues.map(({ path, message }) => ({
          path: path.join("."),
          message,
        })),
      };
    let slug: string;
    try {
      const { data, error } = await createSpecies(parsed.data);
      if (error?.code === "23505")
        return {
          issues: [
            {
              path: "slug",
              message:
                "This unique web address name is already in use. Please choose another.",
            },
          ],
        };
      if (error) {
        console.error("Failed to create species:", error);
        if (error.code === "42501")
          return {
            error:
              "You need to sign in with a staff account to create species.",
          };
        return { error: "The species could not be created. Please try again." };
      }
      if (!data)
        return { error: "The species could not be created. Please try again." };
      slug = data.slug;
    } catch (error) {
      console.error("Failed to create species:", error);
      return { error: "The species could not be created. Please try again." };
    }
    updateTag(SUPABASE_TAG);
    revalidatePath("/", "layout");
    return { href: `/species/${slug}/edit` };
  }

  return (
    <>
      <PageHead
        title="Create species"
        back={{ href: "/species", label: "All species" }}
      />
      <SpeciesForm onSubmit={onSubmit} submitLabel="Create species" />
    </>
  );
}
