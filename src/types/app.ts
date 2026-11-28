export type ActiveTab = 'assistant' | 'studio' | 'study' | 'opportunities' | 'library';

export type AssistantPersonaId = 'executive' | 'planner' | 'researcher' | 'comms';

export interface AssistantPersona {
  id: AssistantPersonaId;
  name: string;
  role: string;
  description: string;
  starterPrompts: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

export interface TaskItem {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  dueLabel?: string;
  rationale?: string;
}

export type ContentFormat =
  | 'article'
  | 'linkedin'
  | 'newsletter'
  | 'launch_brief'
  | 'video_script';

export type ContentTone = 'executive' | 'analytical' | 'conversational' | 'technical';
export type ContentLength = 'concise' | 'standard' | 'longform';

export interface GeneratedContentPack {
  title: string;
  subtitle: string;
  bodyMarkdown: string;
  headlineVariants: string[];
  socialTeaser: string;
  newsletterBlurb: string;
  estimatedReadMinutes: number;
}

export interface LibraryItem {
  id: string;
  title: string;
  category: 'Content Pack' | 'Assistant Brief' | 'Workflow Output' | 'Study Notes';
  formatLabel: string;
  content: string;
  subtitle?: string;
  headlineVariants?: string[];
  socialTeaser?: string;
  newsletterBlurb?: string;
  wordCount: number;
  createdAt: string;
}

export interface WorkflowStageDefinition {
  id: string;
  name: string;
  instruction: string;
}

export interface WorkflowPreset {
  id: string;
  name: string;
  summary: string;
  inputPlaceholder: string;
  stages: WorkflowStageDefinition[];
}

export interface WorkflowStageResult {
  stageId: string;
  stageName: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  output: string;
  durationMs?: number;
}

export type OpportunityCategory =
  | 'scholarship'
  | 'malawi_vacancy'
  | 'international_vacancy';

export interface OpportunityPortal {
  id: string;
  title: string;
  organization: string;
  category: OpportunityCategory;
  region: string;
  eligibility: string;
  url: string;
  notes: string;
}

export interface GroundedSourceLink {
  title: string;
  uri: string;
}

export type StudioMode = 'content' | 'career' | 'workflows';
export type CareerDocType = 'cover_letter' | 'resume' | 'both';
export type CareerVoiceStyle = 'direct' | 'warm' | 'academic' | 'technical';

export interface CareerDocumentResult {
  resumeMarkdown: string;
  coverLetterMarkdown: string;
  clichesAvoided: string[];
  personalizationTips: string[];
}

export type EducationTier = 'primary' | 'secondary' | 'university';

export interface SyllabusQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SyllabusLessonResult {
  topicTitle: string;
  levelLabel: string;
  objectives: string[];
  lessonMarkdown: string;
  workedExamples: Array<{
    problem: string;
    solution: string;
  }>;
  quiz: SyllabusQuizQuestion[];
}

export interface SolverStep {
  stepNumber: number;
  title: string;
  explanation: string;
  expression: string;
}

export interface SolverResult {
  subjectDetected: string;
  topicArea: string;
  finalAnswer: string;
  steps: SolverStep[];
  examTip: string;
  practiceCheck: {
    question: string;
    answer: string;
  };
}
