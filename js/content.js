import { projectLabel, studentName, comparePeople } from './studios.js';

// Site content: add studio years, projects, publications and people here.
// Each collection uses the same card renderer; no layout changes are needed.
export const site = {
  title: 'Urban Evidence Hub',
  subtitle: 'Trace evidence into design',
  homeLabel: 'UrbanLab – Future Healthy Cities',
  hubDescription: 'Explore the evidence and the connections between research, analysis and design.',
  introduction: 'The Urban Evidence Hub brings together research, analyses and design work from the Future Healthy Cities UrbanLab. It makes the evidence behind urban design decisions easier to explore, connecting individual files to projects, themes and one another. Use the knowledge graph to trace these connections, or browse the grid to discover the work of the studio’s students, tutors and partners.',
};

export const projects = [
  { id: 'responsive-neighbourhood', title: 'Responsive Neighbourhood', year: 2026,
    image: 'assets/covers/responsive-neighbourhood.webp', tag: projectLabel('Responsive Neighbourhood', 2026), videoFile: 'Design video.mp4', youtubeId: 'LOlN2T75CwU',
    description: 'Research and design from the Responsive Neighbourhood project.',
    avatar: 'accent', members: ['Raneem Alrifaai', 'Anonymous student 1', 'Niels van Maurik'] },
  { id: 'living-superblocks', title: 'Living Superblocks', year: 2026,
    image: 'assets/covers/living-superblocks.webp', tag: projectLabel('Living Superblocks', 2026), videoFile: 'Impression video.mp4', youtubeId: 'FuVG-b3ahTs',
    description: 'Research and design from the Living Superblocks project.',
    avatar: 'evaluation', members: ['Hilda Khorsandi', 'Tim Pooters', 'Daniel Strauβ'] },
  { id: 'health-islands', title: 'Health Islands', year: 2026,
    image: 'assets/covers/health-islands.webp', tag: projectLabel('Health Islands', 2026), videoFile: 'Health Islands video.mp4', youtubeId: 'hOvoNeKeSkY',
    description: 'Research and design from the Health Islands project.',
    avatar: 'design', members: ['Cas Prinsze', 'Milana Romanova', 'Vera'] },
];

// Studio-owned tools are separate from imported evidence and load only when launched.
export const projectTools = {
  'responsive-neighbourhood': [
    { id: 'who-analysis', title: 'WHO Healthy Cities Analysis', url: 'tools/who-analysis/index.html',
      description: 'Explore health indicators, intervention scenarios and location simulations for Kanaleneiland.' },
    { id: 'pathfinder', title: 'Kanaleneiland Route Assistant', url: 'tools/pathfinder/index.html',
      description: 'Explore walking and cycling routes, adjust sensor inputs and choose destinations on the map.' },
  ],
};

// Event assets can be added here without changing the page renderer.
export const events = [{ id: 'urbanlab-hackathon', title: 'UrbanLab hackathon', year: 2026,
  description: 'Hackathon ideas, results and the event poster from the Future Healthy Cities UrbanLab.',
  poster: null, results: [] }];

// Clearly labelled layout examples; replace with real publications when available.
// Publication: { id, title, year, date, description, image? }.
export const publications = [
  { id: 'example-publication-01', title: 'Example publication 01', year: 2026,
    date: '2026-10-15', image: 'assets/covers/healthy-cities.webp',
    description: 'Example publication 01 introduces research and design insights from the Future Healthy Cities UrbanLab.' },
  { id: 'example-publication-02', title: 'Example publication 02', year: 2026,
    date: '2026-10-01', image: 'assets/covers/healthy-cities.webp',
    description: 'Example publication 02 explores how urban evidence can inform healthier cities.' },
];
// Use logoOnly when the artwork already spells out the partner's name.
// imageFrame excludes built-in white margins without changing the original logo.
export const partners = [
  { id: 'rivm', title: 'RIVM – Rijksinstituut voor Volksgezondheid en Milieu', year: 2026,
    image: 'assets/partners/rivm-nl.png', logoOnly: true,
    imageFrame: { viewBox: '582 0 632 490', width: 1276, height: 553 },
    description: 'This page introduces RIVM – Rijksinstituut voor Volksgezondheid en Milieu, a partner of the Future Healthy Cities UrbanLab.' },
];

// People: students share their project's avatar color. Colors refer to theme.css.
export const students = projects.flatMap(project => project.members.map(studentName).map(title => ({
  id: `student-${title.toLowerCase().replace(/\s+/g, '-')}`, title, year: project.year,
  avatar: project.avatar, role: `Student · ${projectLabel(project.title, project.year)}`, evidenceTag: title,
  description: `${title} participates in the ${project.title} project in the Future Healthy Cities UrbanLab.`,
})));
export const tutors = [
  { id: 'diana-carrillo-silva', title: 'Diana Carrillo Silva', avatar: 'strategy', role: 'Studio tutor',
    description: 'Diana Carrillo Silva is a tutor in the Future Healthy Cities UrbanLab.' },
  { id: 'cem-ataman', title: 'Cem Ataman', avatar: 'conclusion', role: 'Studio tutor',
    description: 'Cem Ataman is a tutor in the Future Healthy Cities UrbanLab.' },
].sort((a, b) => a.title.localeCompare(b.title));
export const peopleGroups = [
  { id: 'partners', title: 'Partners', items: partners },
  { id: 'tutors', title: 'Tutors', items: tutors },
  { id: 'students', title: 'Students', items: students },
];

export const collections = {
  projects: { title: 'Projects', description: 'Explore the projects, and the evidence behind them.', items: projects },
  publications: { title: 'Publications', description: 'Research and reflections from the Future Healthy Cities UrbanLab.',
    empty: 'Publications will be collected here as the studio’s work is published.', items: publications },
  people: { title: 'People', description: 'Meet the students, tutors and partners of the Future Healthy Cities UrbanLab.',
    items: peopleGroups.flatMap(group => group.items) },
  events: { title: 'Events', description: 'Explore UrbanLab events and the work they bring together.', items: events },
};

// Names stay in data; their colours come exclusively from theme.css.
export const buckets = ['Methods', 'Research', 'Analysis', 'Conclusion', 'Simulation', 'Strategy', 'Design', 'Evaluation'];
// Workbook relationships share one label/line definition; colors stay in theme.css.
export const relationshipTypes = [
  { id: 'informs', label: 'Informs', incoming: 'Informed by', meaning: 'Direct input', color: 'var(--graph-arrow)', dash: '' },
  { id: 'supports', label: 'Supports', incoming: 'Supported by', meaning: 'Indirect support', color: 'var(--graph-arrow)', dash: '9 5' },
  { id: 'evaluates', label: 'Evaluates', incoming: 'Evaluated by', meaning: 'Assessment', color: 'var(--graph-arrow)', dash: '2 5' },
];
export const tagGroups = {
  'Knowledge domains': [],
  'Content type': ['Code', 'Dataset', 'Description', 'Diagram', 'Drawing', 'Geospatial information', 'Image', 'Interview / survey', 'Literature', 'Map', 'Video', 'Presentation'],
  'Scale': ['Macro', 'Meso', 'Micro'],
  'Source': ['Author', 'AI-assisted', 'Academic', 'Grey', 'Handbook', 'Policy'],
  'Author': ['Raneem', 'Anonymous student 1', 'Niels', 'Hilda', 'Tim', 'Daniel', 'Cas', 'Milana', 'Vera'],
  'Studio': ['Studio 2026'],
  'Project group': projects.map(project => project.tag),
  'Impact health domain': ['Physical', 'Mental', 'Social', 'Environmental', 'Economic', 'Promotion', 'Facilitation', 'Protection'],
};

// The imported sheets determine available years and projects; these templates supply covers and copy.
const projectTemplates = projects.map(project => ({ ...project }));
export function configureStudios(items) {
  const entries = items.flatMap(item => item.files.flatMap(file => file.framework ? [file.framework] : []));
  const labels = [...new Set(entries.flatMap(entry => entry.projects))];
  const configured = labels.map(tag => {
    const year = Number(tag.match(/ – (\d{4})$/)?.[1] || 2026);
    const title = tag.replace(/ – \d{4}$/, '');
    const template = projectTemplates.find(project => project.title === title);
    const matching = entries.filter(entry => entry.projects.includes(tag));
    const authors = [...new Set(matching.flatMap(entry => entry.authors))];
    const members = template ? [...template.members.filter(member => authors.includes(studentName(member))),
      ...authors.filter(name => !template.members.some(member => studentName(member) === name))] : authors;
    const id = template?.id || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const video = items.flatMap(item => item.files).find(file => file.framework?.projects.includes(tag) && file.fileName === template?.videoFile);
    return { ...template, id: year === 2026 ? id : `${id}-${year}`, title, year, tag,
      description: template?.description || `Research and design from ${title}.`, video: video?.fileUrl,
      members: members.sort((a, b) => comparePeople(studentName(a), studentName(b))) };
  });
  const order = new Map(projectTemplates.map((project, index) => [project.title, index]));
  configured.sort((a, b) => a.year - b.year || (order.get(a.title) ?? Infinity) - (order.get(b.title) ?? Infinity) || a.title.localeCompare(b.title));
  projects.splice(0, projects.length, ...configured);
  tagGroups.Studio = [...new Set(entries.map(entry => `Studio ${entry.studioYear}`))].sort();
  tagGroups['Project group'] = labels;
  tagGroups['Knowledge domains'] = [...new Set(entries.map(entry => entry.knowledgeDomain).filter(Boolean))].sort();
  const authors = new Set(entries.flatMap(entry => entry.authors));
  tagGroups.Author = [...authors].sort(comparePeople);
  const unique = new Map();
  for (const project of projects) for (const name of project.members) {
    const title = studentName(name);
    const evidenceTag = authors.has(title) ? title : name;
    const id = `student-${evidenceTag.toLowerCase().replace(/\s+/g, '-')}`;
    if (!unique.has(id)) unique.set(id, { id, title, year: project.year, avatar: project.avatar || 'accent',
      role: `Student · ${projectLabel(project.title, project.year)}`, evidenceTag,
      description: `${title} participates in the ${projectLabel(project.title, project.year)} project.` });
  }
  students.splice(0, students.length, ...[...unique.values()].sort((a, b) => comparePeople(a.title, b.title)));
  collections.people.items = peopleGroups.flatMap(group => group.items);
}
