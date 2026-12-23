import type { Metadata } from "next";
import { Match } from "@/components/match/match";
import { getShowcase } from "@/lib/server/showcase";

export const metadata: Metadata = { title: "Match" };

export default async function MatchPage() {
  return <Match films={await getShowcase()} />;
}
