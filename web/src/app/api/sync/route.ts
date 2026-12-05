import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { resetDatabase, seedDatabase } from "@/lib/seed";

export async function POST(req: NextRequest) {
  try {
    let reset = false;
    try {
      const body = await req.json();
      reset = Boolean(body?.reset);
    } catch {
      // no JSON body
    }
    if (reset) {
      await resetDatabase();
      return ok({ seeded: true, reset: true });
    }
    await seedDatabase();
    return ok({ seeded: true, reset: false });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Sync failed", 500);
  }
}

export async function GET() {
  return ok({ parcelsSynced: 3, transfersSynced: 1 });
}
