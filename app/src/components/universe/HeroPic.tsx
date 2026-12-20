import { useRouterState } from "@tanstack/react-router";

import { ModulePic } from "./ModulePics";
import { itemFor, sectionFor } from "./nav";

/** The id of the module that owns the current page: a tool if one matches, else its section. */
export function useModuleId(): string | null {
  const { path, mode } = useRouterState({
    select: (s) => ({ path: s.location.pathname, mode: (s.location.search as { mode?: string } | undefined)?.mode }),
  });
  const hit = itemFor(path, mode);
  if (hit) return hit.item.id;
  const sec = sectionFor(path, mode)?.id;
  if (sec) return sec;
  // Pages that are not in the navigation still get their own picture.
  const first = path.split("/").filter(Boolean)[0] ?? "";
  return PATH_PIC[first] ?? (first ? "more" : null);
}

const PATH_PIC: Record<string, string> = {
  account: "account", coach: "coach", judge: "analytics", blueprint: "plan", start: "home", search: "search", more: "more",
  privacy: "settings", family: "profile", offline: "saved", share: "share", insights: "analytics", books: "library",
  subjects: "library", chapters: "learn", "model-test": "mock", "exam-arena": "exam", "verify-email": "account",
};

/** The current module's picture in a glossy bubble, shown beside a page title. Decorative. */
export function HeroPic({ id, size = 60 }: { id?: string; size?: number }) {
  const here = useModuleId();
  const which = id ?? here;
  if (!which) return null;
  return (
    <span className="ih-hero-pic" data-pic={which} aria-hidden="true">
      <span className="ih-hero-pic__glow" />
      <ModulePic id={which} size={size} />
      <span className="ih-hero-pic__spark" />
    </span>
  );
}
