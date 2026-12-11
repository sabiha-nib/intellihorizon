// Supervisor: understands the task type, decides how complex it is, and picks a static plan with only the agents
// the task needs. Plans are data, validated before they run; nothing adds steps at run time.
import type { Plan, RunState } from "./framework";

export type TaskType = "student_question" | "math_photo" | "assessment" | "learning_plan" | "career" | "voice_question";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- plan inputs read loosely shaped step outputs; every agent re-validates its input with zod
const out = (s: RunState, id: string) => s.out[id] as Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- same as above, for the task input
const inp = (s: RunState) => s.input as Record<string, any>;

export function planFor(task: TaskType): Plan<RunState> {
  switch (task) {
    case "student_question":
      return { taskType: task, steps: [
        { id: "intent", agent: "intent", input: (s) => ({ question: inp(s).question, grade: inp(s).grade, medium: inp(s).medium, selectedSubject: inp(s).subjectId ?? null, previousQuestion: inp(s).previousQuestion ?? null }) },
        { id: "retrieve", agent: "retrieval", dependsOn: ["intent"], when: (s) => out(s, "intent").kind === "question",
          input: (s) => ({ scope: { grade: inp(s).grade, medium: inp(s).medium, subjectKey: out(s, "intent").subjectId ?? inp(s).subjectId ?? null, textbookId: out(s, "intent").bookId, chapterId: inp(s).chapterId ?? null }, terms: out(s, "intent").terms }) },
        { id: "teach", agent: "teaching", dependsOn: ["retrieve"], when: (s) => !!s.out.retrieve,
          input: (s) => ({ question: inp(s).question, lang: out(s, "intent").language, excerpts: out(s, "retrieve").excerpts, evidence: out(s, "retrieve").evidence, grade: inp(s).grade }) },
        { id: "quality", agent: "quality", dependsOn: ["teach"], when: (s) => !!s.out.teach, input: (s) => ({ teach: out(s, "teach"), excerpts: out(s, "retrieve").excerpts }) },
      ] };
    case "voice_question":
      return { taskType: task, steps: [
        { id: "voice", agent: "voice", input: (s) => ({ transcript: inp(s).transcript, recognizerLang: inp(s).recognizerLang ?? "unknown" }) },
        ...planFor("student_question").steps.map((st) => st.id === "intent" ? { ...st, dependsOn: ["voice"], input: (s: RunState) => ({ question: out(s, "voice").query, grade: inp(s).grade, medium: inp(s).medium, selectedSubject: inp(s).subjectId ?? null, previousQuestion: inp(s).previousQuestion ?? null }) } : st),
      ] };
    case "math_photo":
      return { taskType: task, steps: [
        { id: "read", agent: "math_vision", input: (s) => ({ image: inp(s).image ?? null, transcript: inp(s).transcript ?? null }) },
        // Retrieval and teaching run only when a step is wrong, to point to the right textbook topic and explain the error.
        { id: "retrieve", agent: "retrieval", dependsOn: ["read"], optional: true, when: (s) => out(s, "read").firstWrong !== null,
          input: (s) => ({ scope: { grade: inp(s).grade, medium: inp(s).medium, subjectKey: "mathematics", textbookId: null, chapterId: null }, terms: inp(s).topicTerms ?? [] }) },
        { id: "teach", agent: "teaching", dependsOn: ["retrieve"], optional: true, when: (s) => out(s, "read").firstWrong !== null && !!s.out.retrieve,
          input: (s) => ({ question: `Step ${out(s, "read").firstWrong + 1} is wrong: ${out(s, "read").steps[out(s, "read").firstWrong]?.line}`, lang: inp(s).lang ?? "bn", excerpts: out(s, "retrieve").excerpts, evidence: out(s, "retrieve").evidence, grade: inp(s).grade }) },
        { id: "quality", agent: "quality", dependsOn: ["teach"], optional: true, when: (s) => !!s.out.teach, input: (s) => ({ teach: out(s, "teach"), excerpts: out(s, "retrieve").excerpts }) },
      ] };
    case "assessment":
      return { taskType: task, steps: [
        { id: "grade", agent: "assessment", input: (s) => ({ item: inp(s).item, response: inp(s).response }) },
        { id: "profile", agent: "profiling", dependsOn: ["grade"], input: (s) => ({ evidence: [...(inp(s).history ?? []), { topic: inp(s).topic, correct: out(s, "grade").correct, difficulty: inp(s).difficulty ?? null, misconception: out(s, "grade").misconception, at: inp(s).at }] }) },
        { id: "adapt", agent: "adaptive", dependsOn: ["profile"], input: (s) => ({ profile: out(s, "profile"), evidence: [...(inp(s).history ?? []), { topic: inp(s).topic, correct: out(s, "grade").correct, difficulty: inp(s).difficulty ?? null, misconception: out(s, "grade").misconception, at: inp(s).at }], titles: inp(s).titles ?? {} }) },
      ] };
    case "learning_plan":
      return { taskType: task, steps: [
        { id: "profile", agent: "profiling", input: (s) => ({ evidence: inp(s).history ?? [] }) },
        { id: "adapt", agent: "adaptive", dependsOn: ["profile"], input: (s) => ({ profile: out(s, "profile"), evidence: inp(s).history ?? [], titles: inp(s).titles ?? {} }) },
      ] };
    case "career":
      // Profiling and career matching don't depend on each other, so they run in parallel.
      return { taskType: task, steps: [
        { id: "profile", agent: "profiling", optional: true, input: (s) => ({ evidence: inp(s).history ?? [] }) },
        { id: "career", agent: "career", input: (s) => ({ interests: inp(s).interests, grade: inp(s).grade }) },
      ] };
  }
}

/** Complexity decides whether a model is needed at all: worked steps and plain arithmetic never call one. */
export function complexity(task: TaskType, input: Record<string, unknown>): "deterministic" | "model_assisted" {
  if (task === "assessment" || task === "learning_plan" || task === "career") return "deterministic";
  if (task === "math_photo" && !input.image) return "deterministic";
  return "model_assisted";
}
