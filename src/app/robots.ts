import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://baywise.app";

/** Search engines may read the public pages; the shop's own screens and customer links stay out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/sign-up", "/sign-in", "/credits"], disallow: ["/dashboard", "/board", "/orders", "/customers", "/vehicles", "/appointments", "/due", "/book/", "/inventory", "/reports", "/settings", "/profile", "/search", "/a/", "/invite/", "/api/", "/onboarding", "/design"] },
    sitemap: `${site}/sitemap.xml`,
  };
}
