"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  clearSessionCookie,
  setActiveCompanyCookie,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { getAuthContext } from "@/lib/context";

export type LoginState = { error?: string };

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: { memberships: { include: { organization: { include: { companies: true } } } } },
  });

  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Invalid email or password." };
  }

  await setSessionCookie(user.id);

  const firstCompany = user.memberships[0]?.organization.companies[0];
  if (firstCompany) {
    await setActiveCompanyCookie(firstCompany.id);
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}

export async function switchCompanyAction(companyId: string) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!ctx.companies.some((c) => c.id === companyId)) {
    throw new Error("You do not have access to that company.");
  }
  await setActiveCompanyCookie(companyId);
  redirect("/dashboard");
}
