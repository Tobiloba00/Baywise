import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://baywise.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${site}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/sign-up`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${site}/sign-in`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${site}/credits`, changeFrequency: "monthly", priority: 0.2 },
  ];
}
