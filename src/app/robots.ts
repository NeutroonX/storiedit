import type { MetadataRoute } from "next";
import { siteAddress } from "@/lib/site";

/** Search engines may read what a visitor without an invite sees. The pictures stay open, since the page is drawn with them. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/img", "/api/og"], disallow: "/api/" },
    sitemap: `${siteAddress()}/sitemap.xml`,
  };
}
