import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { siteName } from "@/lib/wrt/metadata";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Whakatipu Reforestation Trust - Planting history";

export default async function ShareImage() {
  const mark = await readFile(join(process.cwd(), "public/icons/icon-192.png"));

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: "#1f4d34",
        color: "#f3f1ea",
        padding: "72px 84px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {[290, 390, 495, 600, 710].map((diameter) => (
        <div
          key={diameter}
          style={{
            position: "absolute",
            left: 1080 - diameter / 2,
            top: 468 - diameter / 2,
            width: diameter,
            height: diameter,
            borderRadius: "50%",
            border: "2px solid #4b7656",
          }}
        />
      ))}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          fontSize: 28,
          fontWeight: 700,
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 16,
            backgroundImage: `url(data:image/png;base64,${mark.toString("base64")})`,
            backgroundSize: "cover",
          }}
        />
        {siteName}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 96,
          lineHeight: 0.98,
          fontWeight: 700,
          marginTop: 28,
        }}
      >
        <span>Planting</span>
        <span style={{ color: "#d6ea8c" }}>history</span>
      </div>
      <div style={{ fontSize: 28, marginTop: 30 }}>
        Explore sites, native species and seasons
      </div>
    </div>,
    size,
  );
}
