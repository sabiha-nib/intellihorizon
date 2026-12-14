import type { DocsConfig } from "./schedule";

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  email: string;
  /** A 256×256 WebP/JPEG data URL made in the browser from the uploaded picture, or null for the initials avatar. */
  photo: string | null;
};

export type DocsSection = {
  id: string;
  part: "pitch" | "tech";
  title: string;
  /** Markdown subset, see markdown.ts. */
  body: string;
  hidden: boolean;
};

export type DocsContent = { teamName: string; team: TeamMember[]; sections: DocsSection[] };

export type DocsPublished = { version: number; publishedAt: string | null; publishedBy: string | null; content: DocsContent };
export type DocsVersion = { version: number; publishedAt: string; publishedBy: string | null; note: string };

export type LiveCount = { label: string; value: number | null; note?: string };
export type LiveFeature = { name: string; route: string; status: "live" | "unavailable"; metric: string | null };
export type LiveApi = { name: string; method: "GET" | "POST"; module: string; auth: string };
export type LiveData = {
  generatedAt: string;
  cachedForSeconds: number;
  counts: LiveCount[];
  features: LiveFeature[];
  apis: LiveApi[];
  httpRoutes: { path: string; methods: string[] }[];
  events: { type: string; n: number }[];
  ai: { provider: string; status: "configured" | "not_configured" }[];
  aiRequests7d: { status: string; n: number }[];
  deploy: { commit: string | null; env: string | null; migrations: number | null };
};

export type DocsPayload =
  | { ok: true; open: true; preview: boolean; admin: boolean; config: DocsConfig; doc: DocsPublished; live: LiveData }
  | { ok: true; open: false; reason: string; opensAt: string | null; closedAt: string | null; admin: boolean };
