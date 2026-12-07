import type { Metadata } from "next";

export const siteName = "Whakatipu Reforestation Trust";
export const siteDescription =
  "Explore the Whakatipu Reforestation Trust’s planting history by site, native species and season in the Whakatipu Basin, New Zealand.";

export function siteOrigin() {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  const appUrl = configured ? new URL(configured) : null;
  const local =
    appUrl && ["localhost", "127.0.0.1", "[::1]"].includes(appUrl.hostname);
  if (productionHost && (!appUrl || local)) return `https://${productionHost}`;
  return appUrl?.origin ?? "http://127.0.0.1:3000";
}

export function publicPageMetadata(
  path: `/${string}`,
  title: string,
  description: string,
  index = true,
): Metadata {
  const images = [
    {
      url: new URL("/share-preview.png", siteOrigin()).href,
      type: "image/png",
      width: 1200,
      height: 630,
      alt: "Whakatipu Reforestation Trust planting history",
    },
  ];

  return {
    title,
    description,
    alternates: { canonical: path },
    robots: {
      index: index && process.env.VERCEL_ENV !== "preview",
      follow: true,
    },
    openGraph: {
      type: "website",
      siteName,
      locale: "en_NZ",
      url: path,
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
