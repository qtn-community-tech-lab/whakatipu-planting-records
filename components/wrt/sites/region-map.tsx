"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Map,
  MapControls,
  MapGeoJSON,
  MapMarker,
  MapPopup,
  MarkerContent,
  useMap,
} from "@/components/ui/map";
import {
  compactPlantCount,
  groupNearbyLocations,
  locationBounds,
  locationMapUrl,
  type MappedSiteLocation,
} from "@/lib/wrt/site-locations";
import { formatNumber, rankMatches, searchKey } from "@/lib/wrt/text";
import { ComboboxInput } from "@/components/ui/inputs";
import type { RegionMapOptions } from "@/lib/wrt/map-region";
import { SplitLine } from "@/components/wrt/shared/quantity";
import { SATELLITE_STYLES } from "@/components/wrt/shared/satellite";
import {
  boundaryFeatures,
  boundaryFill,
  boundaryLine,
  type AreaBoundary,
} from "@/lib/wrt/areas/geometry";

function MapFocus({
  locations,
  boundaries,
  selected,
}: {
  locations: MappedSiteLocation[];
  boundaries: AreaBoundary[];
  selected?: MappedSiteLocation | undefined;
}) {
  const { map, isLoaded } = useMap();
  useEffect(() => {
    if (!map || !isLoaded) return;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? 0
      : 450;
    if (selected) {
      // Sit the marker below centre so its popover has room above it.
      map.easeTo({
        center: [selected.longitude, selected.latitude],
        zoom: 15,
        duration,
        offset: [0, map.getContainer().clientHeight * 0.3],
      });
    } else {
      const bounds = locationBounds([
        ...locations,
        ...boundaries.flatMap(({ coordinates: [ring] }) =>
          ring.map(([longitude, latitude]) => ({ longitude, latitude })),
        ),
      ]);
      if (bounds) map.fitBounds(bounds, { padding: 60, maxZoom: 14, duration });
    }
  }, [map, isLoaded, locations, boundaries, selected]);
  return null;
}

function LocationMarkers({
  locations,
  selectedId,
  onSelect,
}: {
  locations: MappedSiteLocation[];
  selectedId?: string | undefined;
  onSelect: (id: string) => void;
}) {
  const { map, isLoaded } = useMap();
  const [groups, setGroups] = useState<number[][]>(() =>
    locations.map((_, index) => [index]),
  );
  useEffect(() => {
    if (!map || !isLoaded) return;
    const regroup = () => {
      const points = locations.map((location) =>
        map.project([location.longitude, location.latitude]),
      );
      const next = groupNearbyLocations(points);
      setGroups((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
    };
    // The first idle follows the initial fit; later moves and resizes re-group at the new scale.
    map.on("idle", regroup);
    map.on("moveend", regroup);
    map.on("resize", regroup);
    return () => {
      map.off("idle", regroup);
      map.off("moveend", regroup);
      map.off("resize", regroup);
    };
  }, [map, isLoaded, locations]);

  return groups.map((indexes) => {
    const members = indexes
      .map((index) => locations[index])
      .filter((point) => point !== undefined);
    const first = members[0];
    if (!first) return null;
    const clustered = members.length > 1;
    const total = members.reduce((sum, point) => sum + point.split.total, 0);
    const longitude =
      members.reduce((sum, point) => sum + point.longitude, 0) / members.length;
    const latitude =
      members.reduce((sum, point) => sum + point.latitude, 0) / members.length;
    return (
      <MapMarker
        key={members.map((point) => point.id).join("/")}
        longitude={longitude}
        latitude={latitude}
      >
        <MarkerContent>
          <button
            type="button"
            className={`wrt-location-marker${clustered ? " wrt-location-marker--group" : ""}`}
            aria-pressed={!clustered && first.id === selectedId}
            aria-label={
              clustered
                ? `Zoom to ${members.length} nearby locations: ${members.map((point) => point.label).join(", ")}`
                : `Show ${first.label}`
            }
            title={`${formatNumber(total)} recorded plants`}
            onClick={() => {
              if (!clustered) {
                onSelect(first.id);
                return;
              }
              const bounds = locationBounds(members);
              if (bounds && map)
                map.fitBounds(bounds, {
                  padding: 80,
                  maxZoom: 17,
                  duration: window.matchMedia(
                    "(prefers-reduced-motion: reduce)",
                  ).matches
                    ? 0
                    : 450,
                });
            }}
          >
            <span className="tabular-nums">{compactPlantCount(total)}</span>
            {clustered && (
              <span className="wrt-location-marker__places">
                {members.length} places
              </span>
            )}
          </button>
        </MarkerContent>
      </MapMarker>
    );
  });
}

type LocationOption = MappedSiteLocation & { name: string; keys: string[] };

const optionValue = (o: LocationOption) => o.id;
const optionLabel = (o: LocationOption) => o.label;
const noLocation = (q: string) => `No location matches “${q}”.`;

/** A location row: its name, then its site (when that differs) and plants. */
function LocationRow(o: LocationOption) {
  const where = o.siteName === o.label ? "" : `${o.siteName} · `;
  return (
    <span className="cn-species min-w-0">
      <span className="cn-species__common truncate">{o.label}</span>
      <span className="cn-species__latin is-plain truncate">
        {where}
        {compactPlantCount(o.split.total)} recorded plants
      </span>
    </span>
  );
}

export function RegionMap({
  locations,
  boundaries,
  siteName,
  mapOptions,
}: {
  locations: MappedSiteLocation[];
  boundaries: AreaBoundary[];
  siteName?: string | undefined;
  mapOptions: RegionMapOptions;
}) {
  // Grouped by site, so a site's parts sit together; the site name also matches in search.
  const options = useMemo(
    () =>
      locations
        .map((l) => ({
          ...l,
          name: l.label,
          keys: [searchKey(l.label), searchKey(l.siteName)],
        }))
        .sort(
          (a, b) =>
            a.siteName.localeCompare(b.siteName) ||
            a.label.localeCompare(b.label),
        ),
    [locations],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = locations.find((location) => location.id === selectedId);
  const boundaryData = useMemo(
    () => boundaryFeatures(boundaries),
    [boundaries],
  );
  const mapRef = useRef<HTMLDivElement>(null);
  // Bring the whole map on screen when a location is chosen, so its popover is never cut off by the page edge.
  useEffect(() => {
    if (!selectedId) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    mapRef.current?.scrollIntoView({
      block: "nearest",
      behavior: reduce ? "auto" : "smooth",
    });
  }, [selectedId]);

  return (
    <div className="flex flex-col gap-4">
      {options.length > 0 && (
        <ComboboxInput
          label="Choose a location"
          fieldClassName="wrt-location-picker"
          items={options}
          value={selected?.id ?? ""}
          onChange={(id) => setSelectedId(id || null)}
          getValue={optionValue}
          getLabel={optionLabel}
          rank={rankMatches}
          renderItem={LocationRow}
          placeholder={`Search ${options.length} ${options.length === 1 ? "location" : "locations"}`}
          clearLabel="Show all locations"
          empty={noLocation}
        />
      )}
      <div
        ref={mapRef}
        className="h-[320px] w-full scroll-my-24 overflow-hidden rounded-lg sm:h-[420px]"
        role="region"
        aria-label={siteName ? `Map of ${siteName}` : "Map of planting sites"}
      >
        <Map {...mapOptions} theme="light" styles={SATELLITE_STYLES}>
          <MapFocus
            locations={locations}
            boundaries={boundaries}
            selected={selected}
          />
          <MapGeoJSON
            data={boundaryData}
            fillPaint={boundaryFill}
            linePaint={boundaryLine}
          />
          <MapControls showFullscreen />
          <LocationMarkers
            key={`markers:${locations.map((location) => location.id).join("/")}`}
            locations={locations}
            selectedId={selected?.id}
            onSelect={setSelectedId}
          />
          {selected && (
            <MapPopup
              key={`popup:${selected.id}`}
              longitude={selected.longitude}
              latitude={selected.latitude}
              closeButton
              closeOnClick={false}
              focusAfterOpen={false}
              anchor="bottom"
              offset={26}
              onClose={() => setSelectedId(null)}
              className="wrt-mappop !max-w-none"
            >
              <div className="wrt-mappop__body">
                <span className="wrt-mappop__eyebrow">
                  {selected.countScope === "part"
                    ? "Part of a site"
                    : "Whole site"}{" "}
                  · approximate
                </span>
                <h3 className="wrt-mappop__title">{selected.label}</h3>
                <p className="wrt-mappop__figure m-0">
                  <b className="tabular-nums">
                    {formatNumber(selected.split.total)}
                  </b>
                  <span>recorded plants</span>
                </p>

                {!siteName && (
                  <Link
                    href={`/sites/${selected.siteSlug}`}
                    className="wrt-mappop__go"
                  >
                    View site history →
                  </Link>
                )}
              </div>
            </MapPopup>
          )}
        </Map>
      </div>
      {locations.length > 0 && (
        <div aria-live="polite" aria-atomic="true">
          {selected ? (
            <div className="flex flex-col gap-2">
              <strong>{selected.label}</strong>
              <p className="wrt-prose m-0">
                <b className="tabular-nums">
                  {formatNumber(selected.split.total)}
                </b>{" "}
                recorded plants ·{" "}
                {selected.countScope === "part"
                  ? "this part of the site"
                  : "whole site"}
              </p>
              <SplitLine split={selected.split} />
              {selected.description.trim() && (
                <p className="wrt-prose m-0">{selected.description}</p>
              )}
              <p className="wrt-muted m-0 tabular-nums">
                Approximate latitude: {selected.latitude.toFixed(4)} ·
                longitude: {selected.longitude.toFixed(4)}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {!siteName && (
                  <Link
                    href={`/sites/${selected.siteSlug}`}
                    className="cn-link"
                  >
                    View {selected.siteName} →
                  </Link>
                )}
                <a
                  href={locationMapUrl(selected)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cn-link"
                >
                  Open in Google Maps ↗
                </a>
                {selected.sourceUrl && (
                  <a
                    href={selected.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cn-link"
                  >
                    Coordinate reference ↗
                  </a>
                )}
              </div>
            </div>
          ) : (
            <p className="wrt-muted m-0">
              Select a marker or choose a location to see coordinates and
              sources. Click a group to zoom into nearby places.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
