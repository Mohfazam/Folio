"use client";

import { useState } from "react";

const FAQ_ITEMS = [
  {
    question: "Does Foolioo speak Hindi, Hinglish, and Indian English naturally?",
    answer:
      "Yes. Foolioo is tuned specifically for Indian callers—switching comfortably between Indian English, Hindi, and everyday Hinglish with fast response speed so conversations feel natural rather than robotic.",
  },
  {
    question: "Do unanswered or voicemail calls use up my credits?",
    answer:
      "No. Credits only count toward connected talk time (~1 credit per 10 seconds of live conversation). Ringing, busy lines, and unanswered dials do not drain your monthly credits.",
  },
  {
    question: "Can I call leads from my own business phone number?",
    answer:
      "Yes. On Pro and Scale plans, you can connect your own verified outbound business number so leads recognize your caller ID and call back directly.",
  },
  {
    question: "How quickly can I upload a CSV or Excel sheet and start calling?",
    answer:
      "Most teams launch their first outbound campaign in under 15 minutes. Upload your contact sheet, write or pick your call script, set your calling hours, and start dialing.",
  },
  {
    question: "What happens if a lead asks something off-script or asks for a human?",
    answer:
      "Built-in safety rules keep the agent from guessing or promising unauthorized discounts. If a lead asks an out-of-scope question or requests a person, Foolioo politely wraps up and immediately alerts your team with the full call summary and transcript.",
  },
];

export const Faq = () => {
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const toggleItem = (idx: number) => {
    setOpenIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  };

  return (
    <section
      id="faq"
      className="w-full scroll-mt-20 bg-[#FBF9F2] border-t border-[#E3DFD3] py-14 md:py-20"
    >
      <div className="mx-auto grid w-full max-w-[1280px] gap-8 px-5 sm:px-8 md:px-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div className="flex flex-col items-start text-left">
          <span className="font-['Space_Grotesk'] text-[11px] font-semibold uppercase tracking-[1.5px] text-[#525552]">
            COMMON QUESTIONS
          </span>
          <h2 className="mt-4">
            <span className="block font-['Newsreader'] text-[34px] font-normal leading-[1.14] tracking-[-0.7px] text-[#1B1C18] sm:text-[42px]">
              Questions about{" "}
              <span className="italic">getting started.</span>
            </span>
          </h2>
        </div>

        <div className="divide-y divide-[#E3DFD3] overflow-hidden rounded-2xl border border-[#E3DFD3] bg-white shadow-[0_4px_20px_rgba(27,28,24,0.03)]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndices.includes(idx);
            return (
              <div key={item.question}>
                <button
                  type="button"
                  onClick={() => toggleItem(idx)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${idx}`}
                  className="flex w-full items-center justify-between gap-4 px-4 py-5 text-left sm:px-6 transition-colors hover:bg-[#FCFBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FD7032]"
                >
                  <span className="font-['Space_Grotesk'] text-[15px] font-semibold leading-[1.4] text-[#1B1C18]">
                    {item.question}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[#1B1C18] transition-colors duration-200 ${
                      isOpen
                        ? "border-[#1B1C18] bg-[#1B1C18] text-white"
                        : "border-[#DCD8CC] bg-[#FBF9F2] text-[#1B1C18]"
                    }`}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </span>
                </button>

                <div
                  id={`faq-answer-${idx}`}
                  aria-hidden={!isOpen}
                  inert={!isOpen}
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-4 pb-5 pt-0.5 sm:px-6 font-['Space_Grotesk'] text-[14px] leading-[22px] text-[#525552]">
                      {item.answer}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
