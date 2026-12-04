import "server-only";

import { programs } from "@/app/programs/live/data/programData";
import { recordedCourses } from "@/app/recorded/data/recordedData";
import { workshops } from "@/app/workshops/data/workshopData";

/**
 * Single server-side source of truth for course price and delivery links.
 *
 * Reuses the existing data modules (so nothing is duplicated), and keeps the
 * WhatsApp / Zoom links out of any client payload: the browser sends only a
 * slug, and the server decides what it costs and where the buyer belongs.
 */
export type CatalogCourse = {
  slug: string;
  type: "live" | "recorded" | "workshop";
  title: string;
  price: number;
  whatsappLink?: string;
  zoomMeetingLink?: string;
};

function buildIndex(): Map<string, CatalogCourse> {
  const index = new Map<string, CatalogCourse>();
  const put = (course: CatalogCourse) => index.set(`${course.type}:${course.slug}`, course);

  for (const [slug, program] of Object.entries(programs)) {
    put({
      slug,
      type: "live",
      title: program.title,
      price: program.fee.amount,
      whatsappLink: program.whatsappLink,
    });
  }

  for (const course of recordedCourses) {
    put({
      slug: course.slug,
      type: "recorded",
      title: course.title,
      price: course.discountedPrice,
      whatsappLink: course.whatsappLink,
    });
  }

  for (const workshop of workshops) {
    put({
      slug: workshop.slug,
      type: "workshop",
      title: workshop.title,
      price: workshop.fees,
      whatsappLink: workshop.whatsappLink,
      zoomMeetingLink: workshop.zoomMeetingLink,
    });
  }

  return index;
}

const INDEX = buildIndex();

export function findCourse(slug: string, type?: string): CatalogCourse | null {
  if (!slug) return null;
  if (type) return INDEX.get(`${type}:${slug}`) ?? null;

  // No type supplied: only acceptable when the slug is unambiguous.
  const matches = [...INDEX.values()].filter((course) => course.slug === slug);
  return matches.length === 1 ? matches[0] : null;
}

export function authoritativePrice(slug: string, type?: string): number | null {
  const course = findCourse(slug, type);
  return course ? course.price : null;
}

/**
 * Coupon table moved server-side (it previously lived in the apply page).
 * A coupon can only ever *lower* the authoritative price.
 */
export const SERVER_COUPONS: Record<string, Record<string, number>> = {
  "databricks-architect": {
    NITYACLOUDTECH2026: 20000,
    NITYACLOUDTECHDATABRICKS15: 15000,
  },
  "microsoft-fabric-data-engineer": {
    NITYACLOUDTECHFABRIC15: 15000,
  },
  "fabric-databricks-combo": {
    COMBO30: 30000,
    COMBOSUPER25: 25000,
  },
  "snowflake-data-engineer": {
    SNOWFLAKE40: 12000,
  },
  "aws-data-engineer": {
    AWSDE20: 20000,
    AWSDE40: 15000,
  },
  "agentic-ai": {
    AGENTICAI40: 12000,
  },
};

export function priceWithCoupon(
  slug: string,
  type: string | undefined,
  couponCode?: string | null,
): { price: number; couponApplied: string | null } | null {
  const base = authoritativePrice(slug, type);
  if (base === null) return null;

  const code = (couponCode || "").trim().toUpperCase();
  if (!code) return { price: base, couponApplied: null };

  const discounted = SERVER_COUPONS[slug]?.[code];
  if (discounted === undefined || discounted >= base) {
    return { price: base, couponApplied: null };
  }
  return { price: discounted, couponApplied: code };
}

