// The five public MCP servers IntelliHorizon exposes. This file is pure data so that the /docs page, the Markdown
// export and the discovery endpoint all read one list; servers.server.ts attaches the implementations and a unit test
// checks the two agree.
//
// Every server is read-only and public. None of them returns textbook passage text, answers a student typed, or any
// account data: textbook text is shown only to signed-in students inside the app (licence status), and an MCP client
// has no student session. Nothing here calls a paid model.

export type McpToolInfo = { name: string; title: string; description: string };
export type McpServerInfo = { name: string; title: string; description: string; tools: McpToolInfo[] };

export const MCP_BASE_PATH = "/api/mcp";
export const MCP_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

export const MCP_SERVERS: McpServerInfo[] = [
  {
    name: "curriculum",
    title: "NCTB curriculum",
    description: "Subjects, textbooks and chapters of the NCTB Bangla Medium curriculum that IntelliHorizon teaches.",
    tools: [
      { name: "list_subjects", title: "List subjects", description: "Subjects offered, with English and Bangla names and the classes that have them." },
      { name: "list_textbooks", title: "List textbooks", description: "Registered NCTB textbooks, optionally filtered by class and subject." },
      { name: "list_chapters", title: "List chapters", description: "Chapters of one textbook, in book order, with printed page ranges." },
      { name: "get_chapter", title: "Get chapter", description: "One chapter: its book, page range and how many reviewed questions, formulas and topics it has." },
    ],
  },
  {
    name: "practice",
    title: "Practice questions",
    description: "Published practice questions per chapter, and an answer checker that uses the same grading rules as the app.",
    tools: [
      { name: "list_questions", title: "List questions", description: "Published questions for a chapter, without their answers." },
      { name: "check_answer", title: "Check an answer", description: "Grades an answer to one question and returns whether it is right, with the explanation." },
    ],
  },
  {
    name: "formulas",
    title: "Formula vault",
    description: "Reviewed formulas from the textbooks, each tied to its chapter and printed page.",
    tools: [
      { name: "search_formulas", title: "Search formulas", description: "Find reviewed formulas by name or expression, optionally within one chapter." },
      { name: "get_formula", title: "Get formula", description: "One formula with its variables, units, explanation, example and source page." },
    ],
  },
  {
    name: "knowledge-map",
    title: "Knowledge map",
    description: "Reviewed topics per chapter and the reviewed links between them (prerequisite, related, application, contrast).",
    tools: [
      { name: "list_topics", title: "List topics", description: "Reviewed topics of a chapter, in order." },
      { name: "get_topic", title: "Get topic", description: "One topic with its subtopics and its reviewed links to other topics, with the reason for each link." },
    ],
  },
  {
    name: "docs",
    title: "IntelliHorizon docs",
    description: "The published /docs pitch and technical documentation, and the live figures it shows. Follows the same visibility switch and schedule as /docs.",
    tools: [
      { name: "get_docs_outline", title: "Docs outline", description: "Whether /docs is open, and the list of published sections." },
      { name: "get_docs_section", title: "Docs section", description: "One published section as Markdown, with live blocks filled in." },
      { name: "get_live_stats", title: "Live figures", description: "The aggregate figures /docs shows, read from the running system (cached for 60 seconds)." },
    ],
  },
];

export const mcpEndpoint = (origin: string, name: string) => `${origin.replace(/\/$/, "")}${MCP_BASE_PATH}/${name}`;
