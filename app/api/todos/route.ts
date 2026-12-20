import { taskAccountChanged, taskRequestFailure } from "@/lib/task-request";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dashboard";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const accountError = taskAccountChanged(request, user.id);
    if (accountError) return accountError;
    const todos = await prisma.todoItem.findMany({
      where: { userId: user.id },
      orderBy: [{ isDone: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ todos });
  } catch (error) {
    return taskRequestFailure(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const accountError = taskAccountChanged(request, user.id);
    if (accountError) return accountError;
    const body = (await request.json()) as {
      id?: string;
      title?: string;
      description?: string;
      estimatedMinutes?: number | null;
      priority?: "LOW" | "MEDIUM" | "HIGH";
      difficulty?: "EASY" | "MEDIUM" | "HARD" | "BOSS";
      createdAt?: string;
    };

    const title = body.title?.trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required." }, { status: 400 });
    }

    const createdAt = body.createdAt ? new Date(body.createdAt) : null;
    const data = {
      userId: user.id, title,
      description: body.description?.trim() || null,
      estimatedMinutes: body.estimatedMinutes ?? null,
      priority: body.priority ?? "MEDIUM",
      difficulty: body.difficulty ?? "EASY",
      ...(createdAt && !Number.isNaN(createdAt.getTime()) ? { createdAt } : {}),
    };
    if (body.id !== undefined) {
      if (typeof body.id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.id))
        return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
      // A lost acknowledgement must not create a second task on retry.
      const inserted = await prisma.todoItem.createMany({ data: [{ ...data, id: body.id }], skipDuplicates: true });
      const todo = await prisma.todoItem.findFirst({ where: { id: body.id, userId: user.id } });
      if (!todo) return NextResponse.json({ error: "Task ID is unavailable." }, { status: 409 });
      return NextResponse.json({ todo }, { status: inserted.count ? 201 : 200 });
    }
    const todo = await prisma.todoItem.create({ data });
    return NextResponse.json({ todo }, { status: 201 });
  } catch (error) {
    return taskRequestFailure(error);
  }
}
