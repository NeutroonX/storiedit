import type { MetadataRoute } from "next";
import { siteAddress } from "@/lib/site";

/** Only the page that opens without an invite. Every other address leads to it. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${siteAddress()}/invite` }];
}
