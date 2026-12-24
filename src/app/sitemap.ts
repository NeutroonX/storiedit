import type { MetadataRoute } from "next";
import { siteAddress } from "@/lib/site";

/** Only the pages that open without an invite. Every other address leads to the first of them. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/invite", "/privacy"].map((path) => ({ url: `${siteAddress()}${path}` }));
}
