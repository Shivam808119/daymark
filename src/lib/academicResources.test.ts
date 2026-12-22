import { describe, expect, it } from 'vitest';
import { academicBooks } from './academicBookPlan';
import { academicResources } from './academicResources';

describe('academic book resources', () => {
  it('has a descriptive HTTPS resource for each book', () => {
    for (const book of academicBooks) {
      const resources = academicResources.filter(resource => resource.bookId === book.id);
      expect(resources.length).toBeGreaterThan(0);
      for (const resource of resources) {
        expect(new URL(resource.url).protocol).toBe('https:');
        expect(resource.why.length).toBeGreaterThan(20);
      }
    }
  });
});
