import { publicPageMetadata } from "@/lib/wrt/metadata";
import { first } from "@/lib/wrt/params";
import Link from "next/link";
import { getPublicWrt } from "@/lib/wrt/public-server";
import { formatNumber, foldMacrons, matchScore } from "@/lib/wrt/text";
import type { SpeciesSummary } from "@/lib/wrt/queries";
import { byTotalDesc, splitOf } from "@/lib/wrt/queries";
import { EmptyState, PageHead, Rule } from "@/components/wrt/shared/page";
import { AutoSubmit } from "@/components/wrt/explore/auto-submit";
import { SpeciesCard } from "@/components/wrt/species/species-card";
import { isAuthenticated } from "@/db/queries/auth";
import { Button } from "@/components/ui/button";
import {
  SHOWS,
  SORTS,
  type ShowKey,
  type SortKey,
} from "@/components/wrt/species/species-meta";
import Form from "next/form";

export const metadata = publicPageMetadata(
  "/species",
  "Plant species",
  "Browse the species in Whakatipu Reforestation Trust’s planting register by Māori, common and scientific name.",
);

function pick<T extends { key: string }>(
  list: readonly T[],
  v: string | undefined,
  fallback: T["key"],
): T["key"] {
  return list.find((o) => o.key === v)?.key ?? fallback;
}

function matches(show: ShowKey, r: SpeciesSummary) {
  const s = r.item;
  if (show === "over5m") return s.over5m === true;
  if (show === "threatened") return s.threatened === true;
  return true;
}

const nameKey = (s: string) => foldMacrons(s).toLowerCase();

function sortRows(rows: SpeciesSummary[], sort: SortKey) {
  const out = [...rows];
  if (sort === "plants") out.sort(byTotalDesc);
  if (sort === "sites")
    out.sort(
      (a, b) => b.placeCount - a.placeCount || b.split.total - a.split.total,
    );
  if (sort === "name")
    out.sort((a, b) =>
      nameKey(a.item.displayName).localeCompare(nameKey(b.item.displayName)),
    );
  if (sort === "botanical")
    out.sort((a, b) =>
      nameKey(a.item.scientificName).localeCompare(
        nameKey(b.item.scientificName),
      ),
    );
  return out;
}

/** Two ways to browse: full-width rows (list) or photo cards four to a row (grid). */
type View = "list" | "grid";
type RegisterState = "active" | "deactivated";

function href(
  sort: SortKey,
  show: ShowKey,
  q = "",
  view: View = "list",
  state: RegisterState = "active",
): `/species${"" | `?${string}`}` {
  const sp = new URLSearchParams();
  if (state === "deactivated") sp.set("state", state);
  if (q) sp.set("q", q);
  if (show !== "all") sp.set("show", show);
  if (sort !== "plants") sp.set("sort", sort);
  if (view !== "list") sp.set("view", view);
  const s = sp.toString();
  return s ? `/species?${s}` : "/species";
}

const SHORT: Record<ShowKey, string> = {
  all: "All",
  over5m: "Over 5 m",
  threatened: "Marked threatened",
};

export default async function SpeciesPage({
  searchParams,
}: Readonly<PageProps<"/species">>) {
  const sp = await searchParams;
  const sort = pick(SORTS, first(sp.sort), "plants");
  const show = pick(SHOWS, first(sp.show), "all");
  const view: View = first(sp.view) === "grid" ? "grid" : "list";
  const state: RegisterState =
    first(sp.state) === "deactivated" ? "deactivated" : "active";

  const [all, authenticated] = await Promise.all([
    getPublicWrt().speciesList(),
    isAuthenticated(),
  ]);
  const register = all.filter(
    (r) => (r.item.deactivatedAt !== null) === (state === "deactivated"),
  );
  const guideCount = register.filter(
    (r) => r.item.photos[0] && r.item.summary,
  ).length;
  const allSplit = splitOf([]);
  for (const r of all)
    for (const k of Object.keys(allSplit) as (keyof typeof allSplit)[])
      allSplit[k] += r.split[k];

  const q = (first(sp.q) ?? "").trim();
  const byName = (r: SpeciesSummary) =>
    !q || matchScore(q, r.item.searchKeys) > 0;
  const shown = sortRows(
    register.filter((r) => matches(show, r) && byName(r)),
    sort,
  );
  const shownSplit = splitOf([]);
  for (const r of shown)
    for (const k of Object.keys(shownSplit) as (keyof typeof shownSplit)[])
      shownSplit[k] += r.split[k];
  const rankOf = new Map(
    [...all]
      .sort(
        (a, b) =>
          b.split.total - a.split.total ||
          a.item.scientificName.localeCompare(b.item.scientificName),
      )
      .map((r, i) => [r.item.slug, i + 1]),
  );
  const counts = {
    all: register.length,
    over5m: register.filter((r) => matches("over5m", r)).length,
    threatened: register.filter((r) => matches("threatened", r)).length,
  } satisfies Record<ShowKey, number>;
  const filtered = show !== "all" || !!q;

  return (
    <>
      <PageHead
        title={`${formatNumber(register.length)} ${state} species`}
        lead={
          <>
            {formatNumber(allSplit.total)} recorded plants across all historical
            species. {guideCount} species have reference photos and
            identification notes.
          </>
        }
        aside={
          <>
            {authenticated && (
              <Button asChild>
                <Link href="/species/new">Create species</Link>
              </Button>
            )}
            <Link
              href="/species/photos"
              className="cn-btn cn-btn--soft cn-btn--sm !no-underline"
            >
              Species reference guide →
            </Link>
          </>
        }
      />

      {/* No card around the list: filters and rows sit straight on the page. */}
      <section className="wrt-species" aria-label="Species">
        <nav aria-label="Species register" className="wrt-stool__show mb-3">
          {(["active", "deactivated"] as const).map((option) => (
            <Link
              key={option}
              href={href(sort, show, q, view, option)}
              className="wrt-stool__opt"
              aria-current={state === option ? "true" : undefined}
            >
              {option === "active" ? "Active" : "Deactivated"}{" "}
              <span className="wrt-stool__n">
                {
                  all.filter(
                    (row) =>
                      (row.item.deactivatedAt !== null) ===
                      (option === "deactivated"),
                  ).length
                }
              </span>
            </Link>
          ))}
        </nav>
        <div className="wrt-stool">
          <Form action="/species" className="wrt-stool__form" role="search">
            {state === "deactivated" && (
              <input type="hidden" name="state" value="deactivated" />
            )}
            {view !== "list" && (
              <input type="hidden" name="view" value={view} />
            )}
            <label className="wrt-stool__search">
              <span className="sr-only">Find a species</span>
              <svg
                viewBox="0 0 16 16"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="7" cy="7" r="4.6" />
                <path d="m10.5 10.5 3.2 3.2" />
              </svg>
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Find a species by any name"
                className="cn-input"
              />
            </label>
            <label className="wrt-stool__show-select">
              <span className="wrt-stool__label">Show</span>
              <select
                key={show}
                name="show"
                defaultValue={show}
                className="wrt-select"
              >
                {SHOWS.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label} ({counts[o.key]})
                  </option>
                ))}
              </select>
            </label>
            <label className="wrt-stool__sort">
              <span className="wrt-stool__label">Sort</span>
              <select name="sort" defaultValue={sort} className="wrt-select">
                {SORTS.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <noscript>
              <button
                type="submit"
                className="cn-btn cn-btn--primary cn-btn--sm"
              >
                Apply
              </button>
            </noscript>
            <AutoSubmit />
          </Form>

          <nav
            aria-label="Show"
            className="wrt-stool__show wrt-stool__show-links"
          >
            {SHOWS.map((o) => (
              <Link
                key={o.key}
                href={href(sort, o.key, q, view, state)}
                className="wrt-stool__opt"
                aria-current={show === o.key ? "true" : undefined}
              >
                {SHORT[o.key]}{" "}
                <span className="wrt-stool__n">{counts[o.key]}</span>
              </Link>
            ))}
          </nav>

          <nav aria-label="View" className="wrt-stool__show wrt-stool__view">
            {(["list", "grid"] as const).map((v) => (
              <Link
                key={v}
                href={href(sort, show, q, v, state)}
                className="wrt-stool__opt"
                title={
                  v === "list" ? "List: one plant per row" : "Grid: photo cards"
                }
                aria-current={view === v ? "true" : undefined}
              >
                {v === "list" ? (
                  <svg
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 4h8M6 8h8M6 12h8" />
                    <path
                      d="M2.5 4h.01M2.5 8h.01M2.5 12h.01"
                      strokeWidth="2.4"
                    />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <rect x="2" y="2" width="5" height="5" rx="1.3" />
                    <rect x="9" y="2" width="5" height="5" rx="1.3" />
                    <rect x="2" y="9" width="5" height="5" rx="1.3" />
                    <rect x="9" y="9" width="5" height="5" rx="1.3" />
                  </svg>
                )}
                {/* Icon only on wide screens; below 1260px the toggle has its own row, so the words show. */}
                <span className="sr-only max-[1261px]:not-sr-only!">
                  {v === "list" ? "List view" : "Grid view"}
                </span>
              </Link>
            ))}
          </nav>

          <p className="wrt-stool__result" aria-live="polite">
            <span>
              <b>{formatNumber(shown.length)}</b>{" "}
              {shown.length === 1 ? "species" : "species"}
              {q && <> matching “{q}”</>}
              {" · "}
              {formatNumber(shownSplit.total)} recorded plants for listed
              species
            </span>
            {filtered && (
              <Link
                href={href(sort, "all", "", view, state)}
                className="wrt-stool__clear"
              >
                Clear filters
              </Link>
            )}
          </p>
        </div>

        {shown.length ? (
          <ul className={view === "grid" ? "wrt-stiles" : "wrt-sgrid"}>
            {shown.map((r) => (
              <SpeciesCard
                key={r.item.slug}
                row={r}
                rank={rankOf.get(r.item.slug) ?? 0}
                tile={view === "grid"}
              />
            ))}
          </ul>
        ) : (
          <EmptyState title="No species match">
            <Link
              href={href("plants", "all", "", "list", state)}
              className="cn-link"
            >
              Show all {state} species →
            </Link>
          </EmptyState>
        )}
      </section>
      <Rule>
        Species are listed as WRT typed them, with te reo Māori names shown with
        macrons. Two names that may be the same species are kept apart until WRT
        rules. Photos are reference images; they do not confirm plants at a WRT
        site. Species without a photo show one ring per season they were
        recorded in.
      </Rule>
    </>
  );
}
