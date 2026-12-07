"use client";
/**
 * What the panel shows at a chosen site before an event is started: its (or the chosen part's) last few seasons
 * of plantings, then its most planted species.
 */
import { ArrowRight, ArrowUpRight, MapPinned } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { loadSiteOverview } from "@/app/events/new/actions";
import { partHref } from "@/components/wrt/sites/site-rows";
import { formatNumber } from "@/lib/wrt/text";
import { FigureList } from "@/components/wrt/shared/figure-list";
import { Skeleton } from "@/components/ui/skeleton";
// The form's own frame and Next button, so the overview sits exactly where the form will.
import * as panel from "../panel-classes";
import { SeasonList } from "@/components/wrt/shared/season-list";
import { StatTiles } from "@/components/wrt/shared/stat-tiles";
import type { PlantTotals } from "../map/sites";
import { useLoad } from "@/components/wrt/shared/use-load";
import s from "./site-overview.module.css";

export function SiteOverview({
  slug,
  partId,
  partName,
  today,
  totals,
  map,
  places = [],
  onPlace,
  onStart,
  canRecord = true,
  startLabel,
  onOpenSeason,
  pinMoved,
  onMovePin,
  onUndoPin,
}: {
  slug: string;
  /** A picture of where it is (the host's mini map): first on the page, and it scrolls up with it. */
  map?: ReactNode;
  /** NZ today, "YYYY-MM-DD": how long ago each season was. */
  today: string;
  /** The chosen part: its own trees and seasons, when it has any recorded. */
  partId: string | null;
  partName?: string | undefined;
  /** Plants and species by site and by `site/part`: the tiles at the top. */
  totals: PlantTotals;
  /** The site's places (its parts), listed under the tiles; `onPlace` opens one's page. `sub` says more (a kept one). */
  places?:
    | readonly { id: string; name: string; sub?: string | undefined }[]
    | undefined;
  onPlace?: ((id: string) => void) | undefined;
  onStart: () => void;
  canRecord?: boolean | undefined;
  /** The start button's words: "Back to your planting event" when one with entries is waiting. */
  startLabel?: string | undefined;
  /** A season's row: open its planting events. `wholeSite` when the seasons shown are the whole site's (the part has none). */
  onOpenSeason?:
    | ((season: { slug: string; label: string }, wholeSite: boolean) => void)
    | undefined;
  /** The site's pin is in the wrong spot: move it here, first, before an event is started there. Not saved yet. */
  pinMoved?: boolean | undefined;
  onMovePin?: (() => void) | undefined;
  onUndoPin?: (() => void) | undefined;
}) {
  // The history couldn't be read: it says so (an event can still be added), and Try again asks once more.
  const {
    loading,
    failed,
    data: o,
    reload: retry,
  } = useLoad(`${slug}/${partId ?? ""}`, () => loadSiteOverview(slug, partId));
  // The header already names the part; only say so when it falls back to the whole site.
  const fellBack = !!partId && !!partName && !!o?.wholeSite;

  return (
    <Frame
      onStart={onStart}
      label={
        startLabel ??
        (canRecord ? "Record a planting" : "Unavailable for new plantings")
      }
      canRecord={canRecord}
      busy={loading}
    >
      {map}
      {onMovePin && pinMoved && (
        <PinFix moved onMove={onMovePin} onUndo={onUndoPin} />
      )}
      {loading ? (
        <div className={s.loading}>
          <span className="sr-only">Loading what&apos;s been planted here</span>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : failed ? (
        <div
          className="cn-callout cn-callout--risk cn-callout--sm"
          role="alert"
        >
          Couldn&apos;t load what&apos;s been planted here.
          {canRecord ? " You can still add a planting event." : ""}{" "}
          <button
            type="button"
            className="cn-btn cn-btn--soft cn-btn--sm"
            onClick={retry}
          >
            Try again
          </button>
        </div>
      ) : !o || o.trees.length === 0 ? (
        <p className={panel.empty}>Nothing recorded here yet.</p>
      ) : (
        <>
          {fellBack && (
            <p className={panel.context}>
              Nothing recorded at {partName} yet. Showing records for All Areas.
            </p>
          )}
          <StatTiles
            stats={tiles(
              totals,
              slug,
              o.wholeSite ? null : partId,
              places.length,
            )}
          />
        </>
      )}
      {/* Right under the tiles (or with nothing recorded yet): the site's places, each a way to its page. */}
      {places.length > 0 && (
        <FigureList
          title="Areas under this site"
          rows={places.map((p) => ({
            key: p.id,
            name: p.name,
            sub: p.sub,
            figure: formatNumber(totals[`${slug}/${p.id}`]?.plants ?? 0),
            onClick: onPlace && (() => onPlace(p.id)),
          }))}
        />
      )}
      {o && o.trees.length > 0 && (
        <>
          {/* Past plantings first: what went in, when, and a way into each season. */}
          <SeasonList
            seasons={o.seasons}
            today={today}
            summary={`Latest ${o.seasons.length === 1 ? "season" : `${o.seasons.length} seasons`}`}
            onOpen={onOpenSeason && ((x) => onOpenSeason(x, o.wholeSite))}
          >
            <Link
              href={
                partId && partName && !o.wholeSite
                  ? partHref(slug, partName)
                  : `/sites/${slug}`
              }
              target="_blank"
              className={s.more}
            >
              Every season on the {partId && !o.wholeSite ? "place" : "site"}{" "}
              page
              <ArrowUpRight size={14} strokeWidth={2.4} />
            </Link>
          </SeasonList>
          <hr className={s.divider} />
          <FigureList
            title="Most planted species"
            rows={o.trees.map((x) => ({
              key: x.id,
              name: x.name,
              italic: x.italic,
              sub: x.second,
              photo: x.photo,
              figure: formatNumber(x.here),
            }))}
          />
        </>
      )}
      {/* Last and quiet: rarely needed, and it changes more than this event. */}
      {onMovePin && !pinMoved && (
        <>
          <hr className={s.divider} />
          <PinFix moved={false} onMove={onMovePin} />
        </>
      )}
    </Frame>
  );
}

/** Plants and species, as on a season; for the whole site, also how many places it has (as listed under them). */
function tiles(
  totals: PlantTotals,
  slug: string,
  partId: string | null,
  places: number,
) {
  const x = totals[partId ? `${slug}/${partId}` : slug];
  const parts = partId ? 0 : places;
  return [
    { label: "Plants", value: formatNumber(x?.plants ?? 0) },
    { label: "Species", value: String(x?.species ?? 0) },
    ...(parts > 0 ? [{ label: "Places", value: String(parts) }] : []),
  ];
}

/** The site's pin in the wrong spot: a quiet link to move it, or once moved (not saved yet), Move again and Undo. */
function PinFix({
  moved,
  onMove,
  onUndo,
}: {
  moved: boolean;
  onMove: () => void;
  onUndo?: (() => void) | undefined;
}) {
  return moved ? (
    <p className={s.pinMoved} role="status">
      <span>Pin moved, not saved yet.</span>
      <button type="button" onClick={onMove}>
        Move again
      </button>
      <button type="button" onClick={onUndo}>
        Undo
      </button>
    </p>
  ) : (
    <button type="button" className={s.movePin} onClick={onMove}>
      <MapPinned size={15} strokeWidth={2.2} aria-hidden="true" />
      Pin in the wrong spot? Move it
    </button>
  );
}

/** The form's frame, with "Record a planting" where the form's Next sits. */
function Frame({
  children,
  onStart,
  label,
  busy,
  canRecord,
}: {
  children: ReactNode;
  onStart: () => void;
  label: string;
  busy?: boolean | undefined;
  canRecord: boolean;
}) {
  return (
    <div className={panel.form}>
      <div className={panel.scroll} aria-busy={busy}>
        {children}
      </div>
      <footer className={panel.foot}>
        <button
          type="button"
          className={panel.next}
          onClick={onStart}
          disabled={!canRecord}
        >
          {label}
          <ArrowRight size={18} strokeWidth={2.2} />
        </button>
      </footer>
    </div>
  );
}
