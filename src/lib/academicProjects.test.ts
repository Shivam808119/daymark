import { describe, expect, it } from 'vitest';
import { academicBooks } from './academicBookPlan';
import { academicProjects } from './academicProjects';

describe('academic projects', () => {
  it('provides an actionable project for each unique book', () => {
    for (const book of academicBooks) {
      const projects = academicProjects.filter(project => project.bookId === book.id);
      expect(projects.length).toBeGreaterThan(0);
      for (const project of projects) {
        expect(project.objective.length).toBeGreaterThan(30);
        expect(project.requirements.length).toBeGreaterThan(0);
        expect(project.technologies.length).toBeGreaterThan(0);
        expect(project.deliverables.length).toBeGreaterThan(0);
      }
    }
    const ids = academicProjects.map(project => `${project.bookId}/${project.id}`);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
