import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Libertad OS",
    short_name: "Libertad",
    description: "Sistema personal para medir el camino a la libertad financiera.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#14532d",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
