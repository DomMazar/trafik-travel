import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { getSiteUrl } from "@/lib/site-url";

/**
 * Генерирует /sitemap.xml для индексации страниц в поисковых системах.
 * Использует "use cache" для пререндеринга при включённом cacheComponents.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("days");

  const baseUrl = getSiteUrl();

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
