import type { MetadataRoute } from "next";
import { COUNTIES, SITE_URL, TOWNS } from "@/data/serviceAreas";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL + "/", lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: SITE_URL + "/service-area", lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: SITE_URL + "/roadside", lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: SITE_URL + "/signup", lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: SITE_URL + "/download", lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: SITE_URL + "/download/apple", lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: SITE_URL + "/download/android", lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: SITE_URL + "/warranty", lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: SITE_URL + "/support", lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: SITE_URL + "/privacy", lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: SITE_URL + "/terms", lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
  for (const town of TOWNS) {
    pages.push({
      url: SITE_URL + "/mobile-mechanic/" + town.slug,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }
  for (const county of COUNTIES) {
    pages.push({
      url: SITE_URL + "/service-area/" + county.slug,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }
  return pages;
}
