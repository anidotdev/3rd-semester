import { getAllProgress, type StepStatus } from '../lib/progress';

const labels: Record<StepStatus, string> = {
  not_started: 'not started',
  in_progress: 'in progress',
  done: 'done',
};

async function syncProgress() {
  const nodes = document.querySelectorAll<HTMLElement>('[data-progress-model][data-progress-step]');
  if (!nodes.length) return;
  const all = await getAllProgress();
  // Dedupe by step: a step page renders its own status node alongside the sidebar one.
  const statusByKey = new Map<string, { status: StepStatus; model: string }>();
  nodes.forEach((node) => {
    const model = node.dataset.progressModel ?? '';
    const step = node.dataset.progressStep ?? '';
    const key = `${model}/${step}`;
    const status: StepStatus = all[key]?.status ?? 'not_started';
    statusByKey.set(key, { status, model });
    node.dataset.status = status;
    const label = node.querySelector<HTMLElement>('[data-status-label]');
    if (label) label.textContent = labels[status];
  });

  const byModel = new Map<string, { done: number; total: number }>();
  let done = 0;
  for (const { status, model } of statusByKey.values()) {
    const entry = byModel.get(model) ?? { done: 0, total: 0 };
    entry.total += 1;
    if (status === 'done') {
      entry.done += 1;
      done += 1;
    }
    byModel.set(model, entry);
  }
  const total = statusByKey.size;

  byModel.forEach((entry, model) => {
    document.querySelectorAll<HTMLElement>(`[data-course-count="${model}"]`).forEach((wrap) => {
      const badge = wrap.querySelector<HTMLElement>('.count-badge');
      if (!badge) return;
      badge.textContent = `${entry.done}/${entry.total}`;
      badge.setAttribute('aria-label', `${entry.done} of ${entry.total} steps done`);
    });
  });

  document.querySelectorAll<HTMLElement>('[data-progress-count]').forEach((counter) => {
    counter.textContent = `${done} / ${total} done`;
  });
  document.querySelectorAll<HTMLElement>('[data-progress-fill]').forEach((fill) => {
    fill.style.width = total ? `${Math.round((done / total) * 100)}%` : '0%';
  });
  document.querySelectorAll<HTMLElement>('[data-progress-track]').forEach((track) => {
    track.setAttribute('aria-valuemax', String(total));
    track.setAttribute('aria-valuenow', String(done));
  });
}

syncProgress();
window.addEventListener('tensorwren-progress', () => {
  void syncProgress();
});