import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, getActiveCompanyIdCookie } from "@/lib/auth";
import { can, type Capability } from "@/lib/permissions";
import type { Role } from "@prisma/client";

export type AuthContext = {
  user: { id: string; name: string; email: string };
  organizationId: string;
  organizationName: string;
  role: Role;
  company: {
    id: string;
    name: string;
    code: string;
    baseCurrency: string;
    locale: string;
    timezone: string;
    fiscalYearStartMonth: number;
  };
  companies: { id: string; name: string; code: string; organizationId: string }[];
};

/**
 * Loads the authenticated user, their memberships, and the currently active
 * company (from cookie, falling back to the first available company).
 * Cached per-request since many server components need it independently.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        include: {
          organization: {
            include: { companies: { where: { active: true }, orderBy: { name: "asc" } } },
          },
        },
      },
    },
  });
  if (!user || !user.active) return null;

  const allCompanies = user.memberships.flatMap((m) =>
    m.organization.companies.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      organizationId: m.organizationId,
    }))
  );
  if (allCompanies.length === 0) return null;

  const activeCompanyId = await getActiveCompanyIdCookie();
  const activeCompanyRef =
    allCompanies.find((c) => c.id === activeCompanyId) ?? allCompanies[0];

  const membership = user.memberships.find(
    (m) => m.organizationId === activeCompanyRef.organizationId
  )!;
  const company = membership.organization.companies.find(
    (c) => c.id === activeCompanyRef.id
  )!;

  return {
    user: { id: user.id, name: user.name, email: user.email },
    organizationId: membership.organizationId,
    organizationName: membership.organization.name,
    role: membership.role,
    company: {
      id: company.id,
      name: company.name,
      code: company.code,
      baseCurrency: company.baseCurrency,
      locale: company.locale,
      timezone: company.timezone,
      fiscalYearStartMonth: company.fiscalYearStartMonth,
    },
    companies: allCompanies,
  };
});

export async function requireAuthContext(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  return ctx;
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export async function requireCapability(capability: Capability): Promise<AuthContext> {
  const ctx = await requireAuthContext();
  if (!can(ctx.role, capability)) {
    throw new ForbiddenError();
  }
  return ctx;
}
