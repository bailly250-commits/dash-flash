import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://dashflash.fr/decouvrir" },
    { url: "https://dashflash.fr/aide" },
  ];
}
