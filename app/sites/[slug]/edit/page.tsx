import { DeactivateSite } from "@/components/wrt/sites/deactivate-site";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import Link from "next/link";
import {
  readSite,
  updateSite,
  deactivateSite,
  listPlantingAreas,
} from "@/db/queries/sites";
import { savePlantingAreas } from "@/app/sites/save-planting-areas";
import { isAuthenticated, requireAuthenticated } from "@/db/queries/auth";
import { SUPABASE_TAG } from "@/db/cache";
import { SiteForm } from "@/components/wrt/sites/SiteForm";
import {
  editSiteSchema,
  SITE_AREA_REQUIRED,
  type EditSiteInput,
  type SiteSubmitResult,
} from "@/db/types";
import { PageHead } from "@/components/wrt/shared/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Edit site" };

export default async function EditSitePage({
  params,
}: Readonly<PageProps<"/sites/[slug]/edit">>) {
  const { slug } = await params;
  await requireAuthenticated(`/sites/${slug}/edit`);
  const [site, areas] = await Promise.all([
    readSite(slug),
    listPlantingAreas(slug),
  ]);
  if (!site || site.deactivated_at) notFound();

  async function onSubmit(input: EditSiteInput): Promise<SiteSubmitResult> {
    "use server";
    if (!(await isAuthenticated())) return { error: "Sign in to edit sites." };
    const parsed = editSiteSchema.safeParse(input);
    if (!parsed.success)
      return {
        issues: parsed.error.issues.map(({ path, message }) => ({
          path: path.join("."),
          message,
        })),
      };
    let savedSlug: string;
    try {
      if (
        !parsed.data.areas.some((area) => !area.existing) &&
        !(await listPlantingAreas(slug)).length
      )
        return { issues: [{ path: "areas", message: SITE_AREA_REQUIRED }] };
      const { data, error } = await updateSite(slug, {
        name: parsed.data.name,
        description: parsed.data.description,
        areas: parsed.data.areas,
      });
      if (error?.code === "42501") {
        console.error("Database denied the site save:", error);
        return {
          error:
            "The database denied the site save. Please contact an administrator.",
        };
      }
      if (error || !data)
        return { error: "The site could not be saved. Please try again." };
      savedSlug = data.slug;
    } catch {
      return { error: "The site could not be saved. Please try again." };
    }
    const { savedAreas, issues } = await savePlantingAreas(
      slug,
      parsed.data.areas,
    );
    updateTag(SUPABASE_TAG);
    revalidatePath("/", "layout");
    if (issues.length)
      return {
        savedAreas,
        issues,
        error:
          "The site and any successful areas were saved. Some areas could not be saved. Your changes are still here; please retry the unsaved areas.",
      };
    return { href: `/sites/${savedSlug}` };
  }

  async function onDeactivate(): Promise<SiteSubmitResult> {
    "use server";
    if (!(await isAuthenticated()))
      return { error: "Sign in to deactivate sites." };
    try {
      const { data, error } = await deactivateSite(slug);
      if (error?.code === "42501")
        return {
          error:
            "You need to sign in with a staff account to deactivate sites.",
        };
      if (error || !data)
        return {
          error: "The site could not be deactivated. Please try again.",
        };
    } catch {
      return { error: "The site could not be deactivated. Please try again." };
    }
    updateTag(SUPABASE_TAG);
    revalidatePath("/", "layout");
    return { href: `/sites/${slug}` };
  }

  return (
    <>
      <PageHead
        title={`Edit ${site.name}`}
        back={{ href: "/sites", label: "All sites" }}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary">
              <Link href={`/sites/${slug}`}>View site</Link>
            </Button>
            <DeactivateSite name={site.name} onDeactivate={onDeactivate} />
          </div>
        }
      />
      <SiteForm
        key={slug}
        values={site}
        areas={areas}
        onSubmit={onSubmit}
        submitLabel="Save site and areas"
        cancelHref={`/sites/${slug}`}
      />
    </>
  );
}
