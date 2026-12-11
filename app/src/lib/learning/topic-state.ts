// Topic state labels (moved from the retired TopicWise page; still used by Learning Twin and family view).
import type { L } from "../../content/types";
import type { TopicState } from "./quiz";

export const STATE: Record<TopicState, { label: L; tone: "neutral" | "brand" | "amber" | "mint" | "pink"; means: L }> = {
  not_explored: { label: { en: "Not explored", bn: "অন্বেষণ হয়নি" }, tone: "neutral", means: { en: "No checked material or questions here yet.", bn: "এখানে এখনো যাচাই করা উপাদান বা প্রশ্ন নেই।" } },
  available: { label: { en: "Available to learn", bn: "শেখার জন্য প্রস্তুত" }, tone: "neutral", means: { en: "Checked material or questions are ready; you haven't started.", bn: "যাচাই করা উপাদান বা প্রশ্ন প্রস্তুত; তুমি শুরু করোনি।" } },
  learning: { label: { en: "Learning", bn: "শিখছ" }, tone: "brand", means: { en: "You've opened the chapter but haven't answered its questions yet.", bn: "অধ্যায় খুলেছ, কিন্তু প্রশ্নের উত্তর দাওনি।" } },
  practicing: { label: { en: "Practising", bn: "অনুশীলন চলছে" }, tone: "brand", means: { en: "Some answers so far; not enough for a pattern.", bn: "কিছু উত্তর আছে; ধরন বোঝার মতো যথেষ্ট নয়।" } },
  developing: { label: { en: "Developing", bn: "উন্নতি হচ্ছে" }, tone: "amber", means: { en: "3+ different questions and 60%+ of your last 10 answers right.", bn: "৩+ ভিন্ন প্রশ্ন আর শেষ ১০টির ৬০%+ ঠিক।" } },
  demonstrated: { label: { en: "Demonstrated", bn: "প্রমাণিত" }, tone: "mint", means: { en: "5+ different questions right, a revision answered right, and 70%+ of your last 10 right.", bn: "৫+ ভিন্ন প্রশ্ন ঠিক, একটি পুনরালোচনা ঠিক, আর শেষ ১০টির ৭০%+ ঠিক।" } },
  needs_revision: { label: { en: "Needs revision", bn: "পুনরালোচনা দরকার" }, tone: "pink", means: { en: "At least one of its questions is due for revision.", bn: "অন্তত একটি প্রশ্ন পুনরালোচনার সময় হয়েছে।" } },
};
