import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db";
import { createSession, verifyPassword } from "@/server/auth";
import { ApiError, errorResponse, parseBody } from "@/server/api";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await parseBody(req, schema);
    const user = await db.user.findUnique({ where: { email: body.email } });
    // Sabit hata mesajı: hesabın var olup olmadığını sızdırmaz
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) throw new ApiError(401, "E-posta veya parola hatalı");
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
