import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db";
import { createSession, hashPassword } from "@/server/auth";
import { ApiError, errorResponse, parseBody } from "@/server/api";

const schema = z.object({
  displayName: z.string().trim().min(2, "En az 2 karakter").max(40),
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta gir"),
  password: z.string().min(8, "Parola en az 8 karakter olmalı").max(200),
});

export async function POST(req: Request) {
  try {
    const body = await parseBody(req, schema);
    const exists = await db.user.findUnique({ where: { email: body.email } });
    if (exists) throw new ApiError(409, "Bu e-posta ile kayıtlı bir hesap var");
    const user = await db.user.create({
      data: {
        email: body.email,
        displayName: body.displayName,
        passwordHash: await hashPassword(body.password),
        settings: { create: {} },
      },
    });
    await db.auditLog.create({ data: { userId: user.id, action: "user.register", entityType: "User", entityId: user.id } });
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
