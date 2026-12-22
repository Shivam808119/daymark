// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { blocksForDay, isPersonalOpenDay, isPersonalSunday, setScheduleUser } from './Schedule';
import type { Block, DayRecord } from './Schedule';

const block: Block = { id: 'study', title: 'Study', time: '10:00', starts: '10:00', kind: 'study' };
const custom: Block = { ...block, id: 'custom', title: 'Sunday plan' };
const templates = { home: [block], college: [block] };
const row = (date: string, day_blocks: Block[] | null = null): DayRecord => ({ entry_date: date, mode: 'home', targets: [], completed: [], board_note: '', board_path: null, day_blocks });

afterEach(() => { setScheduleUser(''); localStorage.clear(); });
describe('personal Sunday schedule', () => {
  it('leaves Sunday empty, honors a date-specific plan, and keeps weekday routines', () => {
    setScheduleUser('5890ff3f-45f5-4b14-9eb5-9e99cf2d7cfc');
    expect(isPersonalSunday('2026-12-20')).toBe(true);
    expect(blocksForDay('2026-12-20', row('2026-12-20'), templates)).toEqual([]);
    expect(blocksForDay('2026-12-20', row('2026-12-20', [custom]), templates)).toEqual([custom]);
    expect(isPersonalOpenDay('2026-12-25')).toBe(true);
    expect(blocksForDay('2026-12-25', row('2026-12-25'), templates)).toEqual([block]);
    expect(blocksForDay('2026-12-27', row('2026-12-27'), templates)).toEqual([block]);
    expect(blocksForDay('2026-12-25', row('2026-12-25', [custom]), templates)).toEqual([custom]);
    expect(blocksForDay('2026-12-21', row('2026-12-21'), templates)).toEqual([block]);
  });
  it('does not alter Sunday routines for other accounts', () => {
    setScheduleUser('another-account');
    expect(blocksForDay('2026-12-20', row('2026-12-20'), templates)).toEqual([block]);
  });
});
