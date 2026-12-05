import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-utils";
import { getFraudAlerts } from "@/lib/fraud";
import { prisma } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const resolved = searchParams.get("resolved") === "true";
    const alerts = await getFraudAlerts(resolved);
    return ok(alerts);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to get fraud alerts", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { id, resolved = true } = body as { id?: string; resolved?: boolean };
    if (!id) return fail("Alert id is required");
    const updated = await prisma.fraudAlert.update({
      where: { id },
      data: { resolved: Boolean(resolved) },
    });
    return ok(updated);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to update fraud alert", 500);
  }
}
