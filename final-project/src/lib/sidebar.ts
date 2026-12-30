/** Ask the layout to close the sidebar drawer (used before Clerk opens a modal). */
export function closeSidebarDrawer(): void {
  document.dispatchEvent(new CustomEvent('sidebar:close'));
}