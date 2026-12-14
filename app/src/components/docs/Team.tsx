import type { TeamMember } from "../../lib/docs/types";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

/** One uniform frame for every member: square, 96px, the same radius and border, photo or initials. */
export function MemberPhoto({ m, size = 96 }: { m: Pick<TeamMember, "name" | "photo">; size?: number }) {
  const box = { width: size, height: size };
  return m.photo ? (
    <img src={m.photo} alt="" width={size} height={size} loading="lazy" decoding="async" style={box} className="shrink-0 rounded-[16px] border border-line object-cover" />
  ) : (
    <span aria-hidden="true" style={box} className="font-display flex shrink-0 items-center justify-center rounded-[16px] border border-line bg-lilac text-2xl font-bold text-ink-mid">
      {initials(m.name)}
    </span>
  );
}

export function TeamGrid({ teamName, team }: { teamName: string; team: TeamMember[] }) {
  if (!team.length) {
    return (
      <div className="ih-empty" data-testid="docs-team-empty">
        <h2>Team not added yet</h2>
        <p>An admin adds members, with photo, role and email, in the docs editor.</p>
      </div>
    );
  }
  return (
    <div data-testid="docs-team">
      {teamName && <p className="font-display mb-4 text-lg font-bold">{teamName}</p>}
      <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {team.map((m) => (
          <li key={m.id} className="flex items-start gap-4" data-testid="docs-member">
            <MemberPhoto m={m} />
            <div className="min-w-0 pt-1">
              <p className="font-display text-[17px] font-bold leading-tight">{m.name}</p>
              {m.role && <p className="mt-1 text-[15px] text-ink-mid">{m.role}</p>}
              {m.email && <a href={`mailto:${m.email}`} className="mt-1 block truncate text-sm text-ink-low underline decoration-dotted underline-offset-4 hover:text-ink">{m.email}</a>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
