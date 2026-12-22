/** Planning estimates supplied by the owner, not verified edition pagination. */
export type AcademicBook = { id: string; title: string; author: string };
export type ReadingBlock = { bookId: string; pages: number; deadline: string };
export type AcademicStage = { title: string; outcome: string; blocks: ReadingBlock[] };

export const academicBooks: AcademicBook[] = [
  { id: 'csa', title: 'Computer System Architecture', author: 'M. Morris Mano' },
  { id: 'cpp', title: 'Programming: Principles and Practice Using C++', author: 'Bjarne Stroustrup' },
  { id: 'discrete', title: 'Discrete Mathematics and Its Applications', author: 'Kenneth H. Rosen' },
  { id: 'probability', title: 'Introduction to Probability', author: 'Joseph K. Blitzstein and Jessica Hwang' },
  { id: 'python', title: 'Introduction to Computation and Programming Using Python', author: 'John V. Guttag' },
  { id: 'mml', title: 'Mathematics for Machine Learning', author: 'Marc Peter Deisenroth, A. Aldo Faisal and Cheng Soon Ong' },
  { id: 'clrs', title: 'Introduction to Algorithms', author: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest and Clifford Stein' },
  { id: 'csapp', title: "Computer Systems: A Programmer's Perspective", author: 'Randal E. Bryant and David R. O’Hallaron' },
  { id: 'ostep', title: 'Operating Systems: Three Easy Pieces', author: 'Remzi H. Arpaci-Dusseau and Andrea C. Arpaci-Dusseau' },
  { id: 'aima', title: 'Artificial Intelligence: A Modern Approach', author: 'Stuart Russell and Peter Norvig' },
  { id: 'elements', title: 'The Elements of Computing Systems', author: 'Noam Nisan and Shimon Schocken' },
  { id: 'sicp', title: 'Structure and Interpretation of Computer Programs — JavaScript Edition', author: 'Harold Abelson, Gerald Jay Sussman, Martin Henz and Tobias Wrigstad' },
  { id: 'database', title: 'Database System Concepts', author: 'Abraham Silberschatz, Henry F. Korth and S. Sudarshan' },
  { id: 'networks', title: 'Computer Networking: A Top-Down Approach', author: 'James F. Kurose and Keith W. Ross' },
  { id: 'ddia', title: 'Designing Data-Intensive Applications', author: 'Martin Kleppmann' },
  { id: 'web-security', title: 'Web Application Security', author: 'Andrew Hoffman' },
  { id: 'swe-google', title: 'Software Engineering at Google', author: 'Titus Winters, Tom Manshreck and Hyrum Wright' },
  { id: 'islp', title: 'An Introduction to Statistical Learning with Applications in Python', author: 'Gareth James, Daniela Witten, Trevor Hastie, Robert Tibshirani and Jonathan Taylor' },
  { id: 'udl', title: 'Understanding Deep Learning', author: 'Simon J. D. Prince' },
  { id: 'ai-engineering', title: 'AI Engineering', author: 'Chip Huyen' },
  { id: 'toc', title: 'Introduction to the Theory of Computation', author: 'Michael Sipser' },
  { id: 'graphics', title: 'Fundamentals of Computer Graphics', author: 'Steve Marschner and Peter Shirley' },
];

export const academicStages: AcademicStage[] = [
  { title: 'Computer Architecture, Programming & Mathematics', outcome: 'Understand hardware, CPU architecture, programming foundations, discrete mathematics and probability.', blocks: [
    { bookId: 'csa', pages: 400, deadline: '2027-01-10' }, { bookId: 'cpp', pages: 656, deadline: '2027-02-09' }, { bookId: 'discrete', pages: 1050, deadline: '2027-03-27' }, { bookId: 'probability', pages: 634, deadline: '2027-04-26' },
  ] },
  { title: 'Computational Foundations, Algorithms & Systems', outcome: 'Develop programming depth, mathematical understanding, algorithmic reasoning, operating-system knowledge and AI foundations.', blocks: [
    { bookId: 'python', pages: 664, deadline: '2027-05-28' }, { bookId: 'mml', pages: 400, deadline: '2027-06-18' }, { bookId: 'clrs', pages: 600, deadline: '2027-07-14' }, { bookId: 'csapp', pages: 400, deadline: '2027-08-01' }, { bookId: 'ostep', pages: 650, deadline: '2027-08-30' }, { bookId: 'aima', pages: 1100, deadline: '2027-10-17' },
  ] },
  { title: 'Advanced Programming, Databases & Networks', outcome: 'Build computer systems, understand programming abstractions and algorithms, and learn how databases and networks operate.', blocks: [
    { bookId: 'elements', pages: 400, deadline: '2027-11-09' }, { bookId: 'sicp', pages: 750, deadline: '2027-12-17' }, { bookId: 'clrs', pages: 470, deadline: '2028-01-07' }, { bookId: 'database', pages: 1250, deadline: '2028-03-01' }, { bookId: 'networks', pages: 800, deadline: '2028-04-05' },
  ] },
  { title: 'Professional Software Engineering', outcome: 'Develop scalable, secure and maintainable software systems and advanced engineering skills.', blocks: [
    { bookId: 'ddia', pages: 650, deadline: '2028-05-04' }, { bookId: 'web-security', pages: 400, deadline: '2028-05-25' }, { bookId: 'csapp', pages: 700, deadline: '2028-06-27' }, { bookId: 'clrs', pages: 242, deadline: '2028-07-09' }, { bookId: 'swe-google', pages: 600, deadline: '2028-08-04' },
  ] },
  { title: 'Artificial Intelligence & Advanced Computing', outcome: 'Understand machine learning, neural networks, computational theory and modern AI applications.', blocks: [
    { bookId: 'islp', pages: 600, deadline: '2028-09-04' }, { bookId: 'udl', pages: 544, deadline: '2028-10-04' }, { bookId: 'ai-engineering', pages: 500, deadline: '2028-10-27' }, { bookId: 'toc', pages: 500, deadline: '2028-11-23' }, { bookId: 'graphics', pages: 716, deadline: '2028-12-29' },
  ] },
];

export const academicStudyRules = { hoursPerDay: 4, pagesPerDayMin: 20, pagesPerDayMax: 25, startDate: '2026-12-22', targetDate: '2028-12-29' } as const;

/** Blocks are consecutive calendar ranges; page counts are estimates, not page numbers. */
export function scheduledAcademicBlocks() {
  let start = academicStudyRules.startDate as string;
  return academicStages.flatMap((stage, stageIndex) => stage.blocks.map(block => {
    const result = { ...block, start, stageIndex };
    const next = new Date(`${block.deadline}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    start = next.toISOString().slice(0, 10);
    return result;
  }));
}
