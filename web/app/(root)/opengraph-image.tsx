import { OG_SIZE, ogCard } from "@/lib/og";

export const alt = "openbudget-be";
export const size = OG_SIZE;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Image() {
  return ogCard("Belgische begroting · Budget belge · Belgian budget", "NL · FR · EN");
}
