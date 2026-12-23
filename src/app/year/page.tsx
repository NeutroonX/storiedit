import type { Metadata } from "next";
import { Recap } from "@/components/recap/recap";

export const metadata: Metadata = { title: "Recap" };

export default function RecapPage() {
  return <Recap />;
}
