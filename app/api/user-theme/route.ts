import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/dashboard";
import { isColorThemeId } from "@/lib/color-themes";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return NextResponse.json({ colorTheme: user.colorTheme });
  } catch (error) {
    console.error("GET /api/user-theme:", error);
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(request: Request) {
  let body: { colorTheme?: unknown };
  try {
    body = (await request.json()) as { colorTheme?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!isColorThemeId(body.colorTheme)) {
    return NextResponse.json({ error: "Choose a valid theme." }, { status: 400 });
  }

  try {
    const user = await getCurrentUser();
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { colorTheme: body.colorTheme },
      select: { colorTheme: true },
    });
    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error("PATCH /api/user-theme:", error);
    return NextResponse.json({ error: "Unable to save theme." }, { status: 401 });
  }
}
