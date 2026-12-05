import SpotsBrowser from "@/components/spots/SpotsBrowser";
import FloatingNavbar from "@/components/layout/FloatingNavBar";
import { getPublishedSpots } from "@/lib/spots";

export default async function SpotsPage() {
  const spots = await getPublishedSpots();

  return <SpotsBrowser spots={spots} navbar={<FloatingNavbar />} />;
}
