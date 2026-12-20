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
  return sectionFor(path, mode)?.id ?? null;
}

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
