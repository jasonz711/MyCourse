import type { CourseSummary } from "@/lib/api";

/**
 * Shown while the API is unreachable or returns no published courses yet,
 * so the storefront is never blank. Same shape as GET /api/v1/courses.
 */
export const PLACEHOLDER_COURSES: CourseSummary[] = [
  {
    id: "ph-1",
    slug: "ai-for-the-month-end-close",
    title: "AI for the Month-End Close",
    summary: "Cut close time without cutting corners — reconciliations, flux analysis and journal drafts, with AI.",
    level: "intermediate",
    price_cents: 34900,
    currency: "AUD",
  },
  {
    id: "ph-2",
    slug: "ai-for-financial-modelling",
    title: "AI for Financial Modelling",
    summary: "Scenario building, variance commentary and board packs — model faster, explain better.",
    level: "advanced",
    price_cents: 44900,
    currency: "AUD",
  },
  {
    id: "ph-3",
    slug: "ai-fundamentals-for-finance",
    title: "AI Fundamentals for Finance",
    summary: "The honest starting point: what these tools are, what they're not, and how to not get burned.",
    level: "beginner",
    price_cents: 19900,
    currency: "AUD",
  },
];