import dsPreset from './src/styles/stratalui/tailwind-preset.mjs';

/** @type {import('tailwindcss').Config} */
export default {
  presets: [dsPreset],
  content: [
    './src/**/*.{astro,html,js,jsx,md,mdx,ts,tsx}',
  ],
};
