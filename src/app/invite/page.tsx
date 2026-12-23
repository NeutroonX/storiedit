import type { Metadata } from "next";
import { Landing } from "@/components/home/landing";
import { getShowcase } from "@/lib/server/showcase";

export const metadata: Metadata = { title: "Join the waitlist" };

export default async function InvitePage() {
  return <Landing films={await getShowcase()} locked />;
}
