import type { Metadata } from "next";
import { WrappedPage } from "@/components/wrapped/wrapped-page";
import { siteAddress } from "@/lib/site";

export const metadata: Metadata = { title: "Wrapped" };

/** The address goes on every picture, so it is the site's own, wherever this copy of it runs. */
export default function Page() {
  return <WrappedPage site={new URL(siteAddress()).host} />;
}
