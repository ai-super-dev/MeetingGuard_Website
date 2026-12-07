import { manifestResponse } from "@/lib/agenda/desktop";

// written once at build time (static export)
export const dynamic = "force-static";

/** The desktop app's manifest in Spanish (linked from the Spanish agenda pages). */
export function GET() {
  return manifestResponse("es");
}
