import type { SectionRow } from "@/offline/repos/contentRepo";

export interface TocLesson<T> {
  section: T;
  /** 0 = the main topic's own text and its sub-topics, 1 = one level below, … */
  level: number;
}

/** A main topic of a chapter: its own text comes first, then everything below it. */
export interface TocGroup<T> {
  id: number;
  title: string;
  lessons: TocLesson<T>[];
}

type Node = Pick<SectionRow, "id" | "parentId" | "title">;

/**
 * Groups a chapter's sections (already in reading order) under their main topics. A section whose parent is not
 * in the list (another licence category) is a main topic itself, as on the server.
 */
export function groupToc<T extends Node>(sections: T[]): TocGroup<T>[] {
  const byId = new Map(sections.map((s) => [s.id, s]));
  const groups = new Map<number, TocGroup<T>>();
  for (const section of sections) {
    let root = section;
    let depth = 0;
    for (let p = section.parentId; p != null && byId.has(p) && depth < 10; p = root.parentId) {
      root = byId.get(p) as T;
      depth++;
    }
    let group = groups.get(root.id);
    if (!group) groups.set(root.id, (group = { id: root.id, title: root.title, lessons: [] }));
    group.lessons.push({ section, level: Math.max(0, depth - 1) });
  }
  return [...groups.values()];
}

/** The main topic to show open: the one read last in this chapter, else the first one that has sub-topics. */
export function groupToOpen<T extends Node>(
  groups: TocGroup<T>[],
  progress: ReadonlyMap<number, { updatedAt: number }>,
): number | null {
  const folding = groups.filter((g) => g.lessons.length > 1);
  let best: number | null = null;
  let latest = 0;
  for (const g of groups) {
    for (const { section } of g.lessons) {
      const at = progress.get(section.id)?.updatedAt ?? 0;
      if (at > latest) {
        latest = at;
        best = g.id;
      }
    }
  }
  return best ?? folding[0]?.id ?? null;
}
