import type { Metadata } from "next";

export const siteName = "Whakatipu Reforestation Trust";
export const siteDescription =
  "Explore the Whakatipu Reforestation Trust’s planting history by site, native species and season in the Whakatipu Basin, New Zealand.";

export function siteOrigin() {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(
    process.env.NEXT_PUBLIC_APP_URL ||
      (productionHost ? `https://${productionHost}` : "http://127.0.0.1:3000"),
  ).origin;
}

export function publicPageMetadata(
  path: `/${string}`,
  title: string,
  description: string,
  index = true,
): Metadata {
  const images = [
    {
      url: new URL("/opengraph-image", siteOrigin()).href,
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
