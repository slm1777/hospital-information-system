"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAction } from "@/lib/audit";
import { roles } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";

const createUserSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(72),
  role: z.enum(roles),
  departmentId: z.string().min(1),
});

export async function createUser(formData: FormData) {
  const actor = await requireModule("admin");
  const parsed = createUserSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
    departmentId: formData.get("departmentId"),
  });

  if (!parsed.success) {
    redirect("/admin?error=invalid");
  }

  const email = parsed.data.email.toLowerCase();
  const department = await prisma.department.findUnique({
    where: { id: parsed.data.departmentId },
  });
  if (!department) {
    redirect("/admin?error=department");
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  try {
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: parsed.data.role,
        departmentId: department.id,
      },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "User",
      entityId: user.id,
      details: { role: user.role, departmentId: user.departmentId },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      redirect("/admin?error=email");
    }
    throw error;
  }

  revalidatePath("/admin");
  redirect("/admin?created=1");
}

export async function setUserActive(formData: FormData) {
  const actor = await requireModule("admin");
  const userId = String(formData.get("userId") ?? "");
  const active = formData.get("active") === "true";

  if (!userId) {
    redirect("/admin?error=invalid");
  }

  if (userId === actor.id && !active) {
    redirect("/admin?error=self");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    redirect("/admin?error=missing");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: active ? { active, failedAttempts: 0, lockedUntil: null } : { active },
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "User",
    entityId: user.id,
    details: { active },
  });

  revalidatePath("/admin");
  redirect("/admin");
}
