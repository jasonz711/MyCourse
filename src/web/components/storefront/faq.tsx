interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Do I need technical skills?",
    answer:
      "No. If you can write a VLOOKUP, you are comfortably ahead of the curve. These courses assume finance knowledge, not coding knowledge.",
  },
  {
    question: "Will my employer allow the tools?",
    answer:
      "Lesson one of every course is exactly that conversation — what's safe, what to ask for, and how to keep your data out of trouble.",
  },
  {
    question: "How long do I keep access?",
    answer:
      "Forever. One purchase, lifetime access, including the updates when the tools change.",
  },
];

export function Faq() {
  return (
    <section className="mx-auto max-w-[700px] pt-16">
      <h2 className="mb-[18px] text-3xl">Things people ask me</h2>
      <div className="[&>details:last-of-type]:border-b">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group border-t border-line">
            <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 px-1 py-4 font-semibold [&::-webkit-details-marker]:hidden">
              {item.question}
              <span
                aria-hidden
                className="font-mono after:content-['+'] group-open:after:content-['\2013']"
              />
            </summary>
            <p className="max-w-[62ch] px-1 pb-[18px] text-sm text-ink-soft">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}