// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
vi.mock('./lib/api', () => ({ listOwned: vi.fn(async () => []), saveOwned: vi.fn(), updateOwned: vi.fn(), removeOwned: vi.fn() }));
import { PlanningBoard } from './PlanningBoard';

test('the pencil opens the form for notices of all types', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); document.body.appendChild(container); const root = createRoot(container);
  await act(async () => { root.render(<PlanningBoard mode="notices"/>); });
  expect(container.querySelector('form')).toBeNull();
  await act(async () => { container.querySelector<HTMLButtonElement>('[aria-label="Edit notices"]')!.click(); });
  expect(container.querySelector('form')).not.toBeNull();
  expect(container.textContent).toContain('Examination'); expect(container.textContent).toContain('Appointment');
  await act(async () => root.unmount()); container.remove();
});
