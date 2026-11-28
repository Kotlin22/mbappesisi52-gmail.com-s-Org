import { AssistantPersona, TaskItem, WorkflowPreset } from '../types/app';

export const ASSISTANT_PERSONAS: AssistantPersona[] = [
  {
    id: 'executive',
    name: 'Executive Brief',
    role: 'Chief of Staff',
    description: 'Synthesizes decisions, structures memos, and surfaces trade-offs quickly.',
    starterPrompts: [
      'Summarize my open tasks into a 3-point morning priority plan.',
      'Draft a crisp weekly leadership update on Q4 product velocity.',
      'Help me prepare 5 sharp questions for a vendor architecture review.',
    ],
  },
  {
    id: 'planner',
    name: 'Daily Planner',
    role: 'Time & Focus',
    description: 'Turns scattered priorities into realistic time blocks and next steps.',
    starterPrompts: [
      'Build a focused 4-hour deep work schedule around my current tasks.',
      'Break down "Launch mobile content campaign" into 5 concrete steps.',
      'Identify which low-leverage items I should delegate or defer today.',
    ],
  },
  {
    id: 'researcher',
    name: 'Research Analyst',
    role: 'Deep Synthesis',
    description: 'Compares frameworks, evaluates options, and structures complex notes.',
    starterPrompts: [
      'Create a structured comparison table of PWA vs. native Android wrapper trade-offs.',
      'Extract key themes and blind spots from a product strategy thesis.',
      'Outline an executive research brief on AI-assisted editorial workflows.',
    ],
  },
  {
    id: 'comms',
    name: 'Comms Partner',
    role: 'Writing & Outreach',
    description: 'Drafts clear client emails, follow-ups, and stakeholder announcements.',
    starterPrompts: [
      'Write a polite, firm follow-up email requesting project sign-off by Thursday.',
      'Turn rough bullet notes into a clear stakeholder status memo.',
      'Draft a concise customer onboarding welcome message.',
    ],
  },
];

export const INITIAL_TASKS: TaskItem[] = [
  {
    id: 'task-1',
    title: 'Finalize Q4 product launch announcement copy',
    priority: 'high',
    completed: false,
    dueLabel: 'Morning Focus',
  },
  {
    id: 'task-2',
    title: 'Review mobile PWA install flow on Android Chrome',
    priority: 'medium',
    completed: false,
    dueLabel: 'Afternoon',
  },
  {
    id: 'task-3',
    title: 'Send weekly stakeholder digest to leadership',
    priority: 'low',
    completed: false,
    dueLabel: 'End of Day',
  },
];

export const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'brief-to-multichannel',
    name: 'Topic Brief to Multi-Channel Pack',
    summary: 'Transforms a raw idea into a structured outline, full article, and LinkedIn post.',
    inputPlaceholder:
      'Paste a topic, product update, or key talking points (e.g., "How small teams automate weekly customer newsletters without losing editorial voice")...',
    stages: [
      {
        id: 'stage-outline',
        name: '01. Strategic Outline',
        instruction:
          'Analyze the source input and build a crisp 4-section editorial outline with key thesis, target audience angle, and supporting proof points.',
      },
      {
        id: 'stage-article',
        name: '02. Publication Draft',
        instruction:
          'Expand the outline into a polished, insightful 450-word article with clear subheadings and concrete takeaways.',
      },
      {
        id: 'stage-social',
        name: '03. Social & Email Adaptation',
        instruction:
          'Create one scannable LinkedIn post (150 words) and one 2-sentence newsletter teaser promoting the full draft.',
      },
    ],
  },
  {
    id: 'notes-to-actions',
    name: 'Meeting Notes to Actions & Follow-Up',
    summary: 'Converts messy call notes into prioritized action items and a ready-to-send email.',
    inputPlaceholder:
      'Paste raw meeting transcript excerpts, voice memo notes, or bullet fragments...',
    stages: [
      {
        id: 'stage-decisions',
        name: '01. Decisions & Action Items',
        instruction:
          'Extract key decisions made, open questions, and a clean owner/action checklist from the raw notes.',
      },
      {
        id: 'stage-email',
        name: '02. Stakeholder Follow-Up Email',
        instruction:
          'Draft a concise, friendly follow-up email summarizing next steps, owners, and target dates ready to paste into an inbox.',
      },
    ],
  },
  {
    id: 'changelog-to-launch',
    name: 'Release Notes to Launch Kit',
    summary: 'Turns technical release bullets into customer-facing release notes and launch copy.',
    inputPlaceholder:
      'List shipped features, bug fixes, or technical improvements (e.g., "Added offline caching, 2x faster sync, dark theme support")...',
    stages: [
      {
        id: 'stage-customer-notes',
        name: '01. Customer Release Notes',
        instruction:
          'Translate the technical changes into clear, benefit-driven release notes grouped by New Capabilities and Improvements.',
      },
      {
        id: 'stage-announcement',
        name: '02. Launch Post & Short Hook',
        instruction:
          'Write a crisp product launch announcement post plus 3 short subject-line hooks for an update email.',
      },
    ],
  },
];
