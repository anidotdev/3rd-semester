import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const cardSchema = z.object({
  slug: z.string(),
  eyebrow: z.string(),
  title: z.string(),
  excerpt: z.string(),
  tags: z.array(z.string()).default([]),
  badge: z.string(),
  meta: z.string(),
  glyph: z.string(),
  lead: z.string(),
  code: z.string().optional(),
  note: z.string().optional(),
});

const courses = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/courses' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    summary: z.string(),
    difficulty: z.string(),
    accent: z.string().optional(),
    eyebrow: z.string(),
    tags: z.array(z.string()).default([]),
    glyph: z.string(),
    lead: z.string(),
    derivation: z.array(z.string()).default([]),
    code: z.string().default(''),
    note: z.string().default(''),
    steps: z.array(
      z.object({
        slug: z.string(),
        title: z.string(),
        summary: z.string(),
        estimatedMinutes: z.number().optional(),
      }),
    ),
  }),
});

const steps = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/steps' }),
  schema: z.object({
    course: z.string(),
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    estimatedMinutes: z.number().optional(),
    starterCode: z.string(),
    tests: z
      .array(
        z.object({
          name: z.string(),
          code: z.string(),
        }),
      )
      .min(1),
  }),
});

const lessons = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/lessons' }),
  schema: cardSchema,
});

const papers = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/papers' }),
  schema: cardSchema,
});

const digest = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/digest' }),
  schema: cardSchema.extend({
    issueDate: z.string(),
    bullets: z.array(z.string()).default([]),
    sources: z.array(z.object({ label: z.string(), url: z.string().url() })).default([]),
  }),
});

export const collections = { courses, steps, lessons, papers, digest };
