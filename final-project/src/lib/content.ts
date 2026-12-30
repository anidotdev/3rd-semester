import { getCollection } from 'astro:content';

export async function getCourses() {
  const entries = await getCollection('courses');
  return entries.sort((a, b) => a.data.eyebrow.localeCompare(b.data.eyebrow));
}

export async function getLessons() {
  const entries = await getCollection('lessons');
  return entries.sort((a, b) => a.data.eyebrow.localeCompare(b.data.eyebrow));
}

export async function getPapers() {
  const entries = await getCollection('papers');
  return entries.sort((a, b) => a.data.eyebrow.localeCompare(b.data.eyebrow));
}

export async function getDigestIssues() {
  const entries = await getCollection('digest');
  return entries.sort((a, b) => b.data.issueDate.localeCompare(a.data.issueDate));
}

export async function getCourseWithSteps(slug: string) {
  const courses = await getCourses();
  const course = courses.find((entry) => entry.data.slug === slug);
  if (!course) return null;
  const stepEntries = await getCollection('steps', ({ data }) => data.course === slug);
  const steps = course.data.steps
    .map((meta) => {
      const entry = stepEntries.find((item) => item.data.slug === meta.slug);
      return entry ? { ...meta, entry } : null;
    })
    .filter((step): step is NonNullable<typeof step> => Boolean(step));
  return { course, steps };
}
