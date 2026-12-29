import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AquaTrace",
    short_name: "AquaTrace",
    description: "Log your well's water level and see the trend.",
    start_url: "/my",
    display: "standalone",
    background_color: "#f3f7fc",
    theme_color: "#ffffff",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
