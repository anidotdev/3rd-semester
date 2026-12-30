import { getCollection } from 'astro:content';

export interface PaletteLink {
  href: string;
  label: string;
  hint?: string;
  keywords?: string;
}

export interface PaletteGroup {
  label: string;
  icon: string;
  items: PaletteLink[];
}

export async function getSearchGroups(): Promise<PaletteGroup[]> {
  const [courses, steps, lessons, papers, digest] = await Promise.all([
    getCollection('courses'),
    getCollection('steps'),
    getCollection('lessons'),
    getCollection('papers'),
    getCollection('digest'),
  ]);

  const sortedCourses = [...courses].sort((a, b) => a.data.eyebrow.localeCompare(b.data.eyebrow));
  const courseOrder = new Map(sortedCourses.map((course) => [course.data.slug, course.data.steps]));
  const orderedSteps = [...steps].sort((a, b) => {
    const aSteps = courseOrder.get(a.data.course) ?? [];
    const bSteps = courseOrder.get(b.data.course) ?? [];
    const aIndex = aSteps.findIndex((step) => step.slug === a.data.slug);
    const bIndex = bSteps.findIndex((step) => step.slug === b.data.slug);
    return a.data.course.localeCompare(b.data.course) || aIndex - bIndex;
  });

  return [
    {
      label: 'models',
      icon: 'layers',
      items: sortedCourses.map((course) => ({
        href: `/models/${course.data.slug}`,
        label: course.data.title,
        hint: course.data.difficulty,
        keywords: course.data.tags.join(' '),
      })),
    },
    {
      label: 'steps',
      icon: 'code',
      items: orderedSteps.map((step) => ({
        href: `/models/${step.data.course}/${step.data.slug}`,
        label: step.data.title,
        hint: step.data.course,
        keywords: `${step.data.course} ${step.data.summary}`,
      })),
    },
    {
      label: 'lessons',
      icon: 'book',
      items: [...lessons]
        .sort((a, b) => a.data.eyebrow.localeCompare(b.data.eyebrow))
        .map((lesson) => ({
          href: `/lessons/${lesson.data.slug}`,
          label: lesson.data.title,
          hint: lesson.data.meta,
          keywords: lesson.data.tags.join(' '),
        })),
    },
    {
      label: 'papers',
      icon: 'paper',
      items: [...papers]
        .sort((a, b) => a.data.eyebrow.localeCompare(b.data.eyebrow))
        .map((paper) => ({
          href: `/papers/${paper.data.slug}`,
          label: paper.data.title,
          hint: paper.data.meta,
          keywords: paper.data.tags.join(' '),
        })),
    },
    {
      label: 'digest',
      icon: 'rss',
      items: [...digest]
        .sort((a, b) => b.data.issueDate.localeCompare(a.data.issueDate))
        .map((issue) => ({
          href: `/digest/${issue.data.slug}`,
          label: issue.data.title,
          hint: issue.data.issueDate,
          keywords: issue.data.tags.join(' '),
        })),
    },
  ].filter((group) => group.items.length > 0);
}
