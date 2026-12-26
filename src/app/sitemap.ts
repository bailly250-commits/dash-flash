import type { MetadataRoute } from "next";
import { marketingPages, SITE_URL } from "@/lib/marketing-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://dashflash.fr/decouvrir" },
    { url: "https://dashflash.fr/aide" },
    { url: "https://dashflash.fr/gestion-achats-fournitures-artisans" },
    ...marketingPages.map((page) => ({ url: SITE_URL + page.path })),
  ];
}
