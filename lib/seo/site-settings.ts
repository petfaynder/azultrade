import { prisma, isDatabaseConfigured } from "@/lib/db";
import {
  identityBrand,
  buildProfile,
  installation,
  profileFields,
  profileKey,
  withProfile,
} from "./site-profile";

async function loadProfile(includeCatalog: boolean) {
  if (!isDatabaseConfigured()) {
    return buildProfile(installation);
  }
  try {
    const [stored, identity, categories] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: profileKey } }),
      prisma.siteSetting.findUnique({ where: { key: "brand.identity" } }),
      includeCatalog
        ? prisma.category.findMany({
            where: { isActive: true },
            select: { name: true, slug: true, silo: { select: { slug: true } } },
            orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
          })
        : Promise.resolve([]),
    ]);
    const parsed = stored ? profileFields.safeParse(stored.valueJson) : null;
    const mappedCats = categories.map((c) => ({
      name: c.name,
      slug: c.slug,
      siloSlug: c.silo?.slug || "agricultural-machinery",
    }));
    return buildProfile(
      installation,
      parsed?.success ? parsed.data : {},
      mappedCats,
      identityBrand(identity?.valueJson),
      parsed?.success === false
    );
  } catch {
    return buildProfile(installation);
  }
}

export async function loadCurrentSiteProfile() {
  return loadProfile(true);
}

export async function seoBrand() {
  try {
    return (await loadProfile(false)).brand;
  } catch {
    return installation.preset?.brand || "Azul Global Trade";
  }
}

export async function withSiteProfile<T>(
  work: () => Promise<T>,
  options?: { allowRepair?: boolean }
): Promise<T> {
  const profile = await loadProfile(true);
  if (profile.profileIssue && !options?.allowRepair) {
    throw new Error("Geçersiz SEO site profilini panelden düzeltin.");
  }
  return withProfile(profile, work);
}
