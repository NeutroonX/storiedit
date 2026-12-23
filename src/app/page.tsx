import { Home } from "@/components/home/home";
import { getShowcase } from "@/lib/server/showcase";

export default async function HomePage() {
  return <Home films={await getShowcase()} />;
}
