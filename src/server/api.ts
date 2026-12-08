import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getCurrentUser, type CurrentUser } from "./auth";

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const notFound = (what = "Kayıt") => new ApiError(404, `${what} bulunamadı`);
export const forbidden = () => new ApiError(403, "Bu işlem için yetkin yok");

/** Route handler sarmalayıcısı: kimlik doğrulama + tutarlı hata biçimi. */
export function withUser<C>(handler: (req: Request, user: CurrentUser, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      const user = await getCurrentUser();
      if (!user) throw new ApiError(401, "Oturum açman gerekiyor");
      return await handler(req, user, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return NextResponse.json({ error: e.message, details: e.details }, { status: e.status });
  if (e instanceof ZodError) return NextResponse.json({ error: "Geçersiz istek", details: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  if (e && typeof e === "object" && "errors" in e && Array.isArray((e as { errors: unknown }).errors))
    return NextResponse.json({ error: "Doğrulama hatası", details: (e as { errors: string[] }).errors }, { status: 422 });
  console.error("[api]", e);
  return NextResponse.json({ error: "Beklenmeyen bir hata oluştu" }, { status: 500 });
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError(400, "Geçersiz JSON");
  }
  return schema.parse(json);
}
