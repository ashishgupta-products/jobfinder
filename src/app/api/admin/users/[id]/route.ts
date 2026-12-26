import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "admin") {
    return NextResponse.json({ error: "Forbidden — Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as { role?: "admin" | "user" };
  if (body.role !== "admin" && body.role !== "user") {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  if (id === current.id && body.role === "user") {
    const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
    if (admins.length <= 1) {
      return NextResponse.json(
        { error: "Cannot demote the last remaining admin." },
        { status: 400 }
      );
    }
  }

  await db.update(users).set({ role: body.role }).where(eq(users.id, id));
  return NextResponse.json({ ok: true, role: body.role });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "admin") {
    return NextResponse.json({ error: "Forbidden — Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  if (id === current.id) {
    return NextResponse.json(
      { error: "You cannot delete your own active admin account." },
      { status: 400 }
    );
  }

  await db.delete(users).where(eq(users.id, id));
  return NextResponse.json({ ok: true });
}
