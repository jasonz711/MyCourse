import { Suspense } from "react";
import { LocaleHeader } from "@/components/storefront/locale-header";
import { LocaleFooter } from "@/components/storefront/locale-footer";
import { Hero } from "@/components/storefront/hero";
import { SquiggleDivider } from "@/components/storefront/squiggle-divider";
import { Letter } from "@/components/storefront/letter";
import { CoursesSection } from "@/components/storefront/course-list";
import { ScrollToHash } from "@/components/storefront/scroll-to-hash";
import { Faq } from "@/components/storefront/faq";

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}>
        <LocaleHeader />
      </Suspense>
      <ScrollToHash />
      <main>
        <Hero />
        <SquiggleDivider />
        <Letter />
        <Suspense fallback={null}>
          <CoursesSection />
        </Suspense>
        <Faq />
      </main>
      <Suspense fallback={null}>
        <LocaleFooter />
      </Suspense>
    </>
  );
}