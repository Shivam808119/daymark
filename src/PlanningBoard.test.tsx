// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
vi.mock('./lib/api', () => ({ listOwned: vi.fn(async (table: string) => table === 'planning_notices' ? [{ id: 'n1', title: 'Python exam', event_date: '2026-12-07', event_time: '09:30:00', category: 'exam', status: 'active', description: '', blocks_study: true, preparation_days: 1 }] : []), saveOwned: vi.fn(), updateOwned: vi.fn(), removeOwned: vi.fn() }));
vi.mock('./lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
import { PlanningBoard } from './PlanningBoard';

test('shows preparation day and the upcoming exam in Today', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); document.body.appendChild(container); const root = createRoot(container);
  await act(async () => { root.render(<PlanningBoard mode="today" date="2026-12-06"/>); });
  expect(container.textContent).toContain('Examination preparation');
  expect(container.textContent).toContain('Python exam');
  await act(async () => root.unmount()); container.remove();
});
