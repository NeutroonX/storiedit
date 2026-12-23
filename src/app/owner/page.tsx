import type { Metadata } from "next";
import { Owner } from "@/components/owner/owner";

export const metadata: Metadata = { title: "Owner", robots: { index: false } };

export default function OwnerPage() {
  return <Owner />;
}
