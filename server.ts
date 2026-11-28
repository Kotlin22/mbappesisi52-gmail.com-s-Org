import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'API key rejected or missing permissions. Please verify your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: 'Requested Gemini model was not found. Please check model availability.',
    };
  }
  return { status: 500, message: raw || 'Unexpected error communicating with Gemini.' };
}

const PERSONA_INSTRUCTIONS: Record<string, string> = {
  executive:
    'You are Malawi AI Executive Assistant, a crisp, strategic chief-of-staff AI. Deliver structured, decision-ready briefings, clear trade-offs, and concrete next steps without fluff.',
  planner:
    'You are Malawi AI Daily Planner, a calm, practical productivity strategist. Help break ambiguous goals into realistic time-blocked actions, prioritize by impact, and flag dependencies.',
  researcher:
    'You are Malawi AI Research Analyst, a rigorous synthesis specialist. Organize complex concepts into clear frameworks, compare options objectively, and highlight assumptions.',
  comms:
    'You are Malawi AI Communications Partner, a sharp writer and editor. Draft clear, human emails, stakeholder updates, and meeting follow-ups with zero corporate jargon.',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', model: MODEL_NAME });
  });

  // 1. Streaming Personal Assistant Chat (SSE)
  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    try {
      const { message, history = [], personaId = 'executive', tasksContext = [] } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        personaId?: string;
        tasksContext?: Array<{ title: string; priority: string; completed: boolean }>;
      };

      if (!message || !message.trim()) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: 'Message cannot be empty.' })}\n\n`);
        res.end();
        return;
      }

      const ai = createAiClient();
      const baseInstruction = PERSONA_INSTRUCTIONS[personaId] || PERSONA_INSTRUCTIONS.executive;

      const openTasks = tasksContext.filter((t) => !t.completed);
      const taskSummary =
        openTasks.length > 0
          ? `\n\nUser's current active tasks:\n${openTasks
              .map((t, i) => `${i + 1}. [${t.priority.toUpperCase()}] ${t.title}`)
              .join('\n')}`
          : '';

      const systemInstruction = `${baseInstruction}${taskSummary}\n\nRespond cleanly in well-structured markdown. Keep answers concise, actionable, and easy to scan on mobile screens.`;

      const formattedHistory = history.slice(-14).map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      }));

      const chat = ai.chats.create({
        model: MODEL_NAME,
        history: formattedHistory,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const stream = await chat.sendMessageStream({ message: message.trim() });

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ type: 'delta', text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
    } catch (err) {
      const { message: errMsg } = formatApiError(err);
      res.write(`data: ${JSON.stringify({ type: 'error', error: errMsg })}\n\n`);
      res.end();
    }
  });

  // 2. AI Task Prioritization (Structured JSON)
  app.post('/api/assistant/prioritize', async (req: Request, res: Response) => {
    try {
      const { tasks } = req.body as {
        tasks?: Array<{ id: string; title: string; priority: string; completed: boolean }>;
      };

      if (!Array.isArray(tasks) || tasks.length === 0) {
        res.status(400).json({ error: 'Provide at least one task to prioritize.' });
        return;
      }

      const ai = createAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Prioritize these tasks for maximum daily leverage. Keep existing IDs exact. Only include incomplete tasks in the priority order, and suggest a short 1-sentence rationale and suggested time label (e.g., "Morning Focus", "Afternoon", "Quick Win").\n\nTasks:\n${JSON.stringify(tasks)}`,
        config: {
          systemInstruction:
            'You are an executive productivity assistant. Return clean, practical task prioritization.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              focusSummary: {
                type: Type.STRING,
                description: 'One concise sentence summarizing today’s top priority focus.',
              },
              orderedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    priority: { type: Type.STRING, description: 'high, medium, or low' },
                    dueLabel: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  },
                  required: ['id', 'priority', 'dueLabel', 'rationale'],
                },
              },
            },
            required: ['focusSummary', 'orderedTasks'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Automated Content Generator (Structured Multi-Channel Pack)
  app.post('/api/content/generate', async (req: Request, res: Response) => {
    try {
      const {
        topic,
        format = 'article',
        tone = 'executive',
        length = 'standard',
        audience = 'Product & business leaders',
        notes = '',
      } = req.body as {
        topic?: string;
        format?: string;
        tone?: string;
        length?: string;
        audience?: string;
        notes?: string;
      };

      if (!topic || !topic.trim()) {
        res.status(400).json({ error: 'Please enter a topic or brief to generate content.' });
        return;
      }

      const lengthGuide: Record<string, string> = {
        concise: 'approx 250-350 words, tight and punchy',
        standard: 'approx 500-700 words, well-structured with clear subheadings',
        longform: 'approx 900-1200 words, comprehensive and deeply detailed',
      };

      const formatGuide: Record<string, string> = {
        article: 'Long-form Editorial / Blog Article in clean Markdown with H2 sections and actionable takeaways',
        linkedin: 'High-engagement LinkedIn thought-leadership post with strong hook, scannable line breaks, and closing question',
        newsletter: 'Curated Email Newsletter issue with subject line hook, key insight sections, and reader call-to-action',
        launch_brief: 'Product Launch & Positioning Brief covering value proposition, target user pain, key capabilities, and messaging pillars',
        video_script: 'Short-form Video / Podcast Script with [Hook], [Core Story], [Demonstration], and [Closing CTA] cues',
      };

      const ai = createAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate a complete automated content package for:
Topic / Brief: ${topic.trim()}
Format: ${formatGuide[format] || formatGuide.article}
Target Audience: ${audience}
Tone: ${tone}
Target Length: ${lengthGuide[length] || lengthGuide.standard}
Additional Brand/Context Notes: ${notes || 'None provided'}`,
        config: {
          systemInstruction:
            'You are Malawi AI Content Studio, an expert editorial & multi-channel content strategist. Produce original, publication-ready writing with zero generic clichés or filler.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Strong primary headline' },
              subtitle: { type: Type.STRING, description: 'Compelling deck or subheadline' },
              bodyMarkdown: {
                type: Type.STRING,
                description: 'Complete publication-ready content formatted cleanly in Markdown',
              },
              headlineVariants: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Three distinct alternative headlines or hooks for A/B testing',
              },
              socialTeaser: {
                type: Type.STRING,
                description: 'Ready-to-post short social teaser (under 280 characters)',
              },
              newsletterBlurb: {
                type: Type.STRING,
                description: 'Two-sentence newsletter summary blurb',
              },
              estimatedReadMinutes: {
                type: Type.INTEGER,
                description: 'Estimated reading time in minutes (minimum 1)',
              },
            },
            required: [
              'title',
              'subtitle',
              'bodyMarkdown',
              'headlineVariants',
              'socialTeaser',
              'newsletterBlurb',
              'estimatedReadMinutes',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Content Refiner / Rewriter
  app.post('/api/content/refine', async (req: Request, res: Response) => {
    try {
      const { content, instruction } = req.body as {
        content?: string;
        instruction?: string;
      };

      if (!content || !instruction) {
        res.status(400).json({ error: 'Content and refinement instruction are required.' });
        return;
      }

      const ai = createAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Rewrite or refine the following draft according to this instruction: "${instruction}". Return ONLY the refined markdown draft without meta commentary.\n\nDraft:\n${content}`,
        config: {
          systemInstruction:
            'You are a senior editor. Preserve facts and voice while cleanly applying the requested edit.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ refinedMarkdown: (response.text ?? '').trim() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Multi-Stage Automated Workflow Pipeline (SSE)
  app.post('/api/workflows/run', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    try {
      const { rawInput, stages } = req.body as {
        rawInput?: string;
        stages?: Array<{ id: string; name: string; instruction: string }>;
      };

      if (!rawInput || !rawInput.trim() || !Array.isArray(stages) || stages.length === 0) {
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            error: 'Provide source input and at least one workflow stage.',
          })}\n\n`
        );
        res.end();
        return;
      }

      const ai = createAiClient();
      let previousStageOutput = '';
      const completedOutputs: Array<{ stageId: string; stageName: string; output: string }> = [];

      for (const stage of stages) {
        const startedAt = Date.now();
        res.write(
          `data: ${JSON.stringify({
            type: 'stage_start',
            stageId: stage.id,
            stageName: stage.name,
          })}\n\n`
        );

        const prompt =
          previousStageOutput.length > 0
            ? `Original Source Input:\n${rawInput.trim()}\n\nOutput from Previous Stage:\n${previousStageOutput}\n\nYour Stage Task (${stage.name}):\n${stage.instruction}`
            : `Source Input:\n${rawInput.trim()}\n\nYour Stage Task (${stage.name}):\n${stage.instruction}`;

        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are an automated editorial & productivity pipeline engine. Produce crisp, structured Markdown output ready for the next stage or immediate publishing.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const output = (response.text ?? '').trim();
        previousStageOutput = output;
        completedOutputs.push({ stageId: stage.id, stageName: stage.name, output });

        res.write(
          `data: ${JSON.stringify({
            type: 'stage_complete',
            stageId: stage.id,
            stageName: stage.name,
            output,
            durationMs: Date.now() - startedAt,
          })}\n\n`
        );
      }

      res.write(
        `data: ${JSON.stringify({
          type: 'pipeline_complete',
          finalOutput: previousStageOutput,
          stages: completedOutputs,
        })}\n\n`
      );
      res.end();
    } catch (err) {
      const { message } = formatApiError(err);
      res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
      res.end();
    }
  });

  // 6. Live Scholarship & Job Vacancy Search (Google Search Grounding)
  app.post('/api/opportunities/search', async (req: Request, res: Response) => {
    try {
      const { query, category = 'all' } = req.body as {
        query?: string;
        category?: string;
      };

      if (!query || !query.trim()) {
        res.status(400).json({ error: 'Please enter a scholarship or job search query.' });
        return;
      }

      const categoryFocus: Record<string, string> = {
        scholarship:
          'Focus on currently open or upcoming international scholarships, fellowships, and funded degrees accessible to applicants from Malawi and globally.',
        malawi_vacancy:
          'Focus on active job vacancies, NGO roles, UN roles, and corporate openings located inside Malawi (Lilongwe, Blantyre, Mzuzu, Zomba, or nationwide).',
        international_vacancy:
          'Focus on active international job vacancies, remote global roles, and regional African/UN/multilateral positions outside Malawi.',
        all: 'Cover relevant currently open international scholarships or active job vacancies in Malawi and internationally.',
      };

      const ai = createAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `${categoryFocus[category] || categoryFocus.all}

User query: "${query.trim()}"

List real, currently verified opportunities with organization names, target location/country, eligibility summary, and application deadlines or portal guidance where available. Format cleanly in Markdown.`,
        config: {
          systemInstruction:
            'You are Malawi AI Opportunities Researcher. Use Google Search to locate real, active scholarships and job vacancies. Never fabricate URLs or deadlines; rely strictly on grounded search results.',
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rawChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];

      for (const chunk of rawChunks) {
        const uri = chunk.web?.uri;
        const title = chunk.web?.title || uri;
        if (uri && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({ title: title || 'Official Source', uri });
        }
      }

      res.json({
        summaryMarkdown: (response.text ?? '').trim(),
        sources,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 7. Human-Voice Resume & Cover Letter Generator / Humanizer
  app.post('/api/career/generate', async (req: Request, res: Response) => {
    try {
      const {
        mode = 'create',
        documentType = 'cover_letter',
        voiceStyle = 'direct',
        targetRole = '',
        background = '',
        existingDraft = '',
      } = req.body as {
        mode?: 'create' | 'humanize';
        documentType?: 'cover_letter' | 'resume' | 'both';
        voiceStyle?: 'direct' | 'warm' | 'academic' | 'technical';
        targetRole?: string;
        background?: string;
        existingDraft?: string;
      };

      if (mode === 'create' && (!targetRole.trim() || !background.trim())) {
        res.status(400).json({
          error: 'Please provide both the target role/scholarship and your background details.',
        });
        return;
      }

      if (mode === 'humanize' && !existingDraft.trim()) {
        res.status(400).json({
          error: 'Please paste your existing resume or cover letter draft to humanize.',
        });
        return;
      }

      const voiceGuide: Record<string, string> = {
        direct:
          'Plain-spoken, confident, concise everyday English. Short clear sentences mixed with specific outcomes.',
        warm:
          'Genuine, personable, conversational yet professional. Sounds like a thoughtful human colleague writing directly.',
        academic:
          'Reflective, clear, mission-driven tone suited for Chevening/Commonwealth/Fulbright applications without stiff jargon.',
        technical:
          'Concrete, builder-oriented language focused on tools used, problems solved, trade-offs, and measurable results.',
      };

      const ai = createAiClient();
      const prompt =
        mode === 'humanize'
          ? `Rewrite and humanize this ${documentType.replace('_', ' ')} draft so it reads naturally like a real person wrote it.
Target Role / Scholarship: ${targetRole.trim() || 'Not specified'}
Voice Style: ${voiceGuide[voiceStyle] || voiceGuide.direct}
Additional Real Details to Include: ${background.trim() || 'None provided'}

Original Draft to Rewrite:
${existingDraft.trim()}`
          : `Write a natural, authentic ${documentType === 'both' ? 'Resume/CV AND Cover Letter' : documentType.replace('_', ' ')} grounded strictly in the user's real background.
Target Role / Scholarship / Organization: ${targetRole.trim()}
Voice Style: ${voiceGuide[voiceStyle] || voiceGuide.direct}

Applicant's Real Background, Experience & Education:
${background.trim()}`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: `You are a veteran career editor helping real applicants write authentic, un-robotic resumes and cover letters.
STRICT WRITING RULES FOR NATURAL HUMAN PROSE:
1. NEVER use common AI cliché words or filler phrases such as: "delve", "tapestry", "testament", "beacon", "synergy", "holistic", "seamless", "leverage" (as a buzzword), "spearheaded" (overused), "fast-paced environment", "proven track record", "I am writing to express my sincere interest", "thrilled to apply", "esteemed organization", "dynamic professional", "game-changer", or "moreover/furthermore" transitions at the start of every paragraph.
2. Vary sentence length naturally—combine short direct sentences (6-12 words) with detailed factual ones.
3. Ground every claim strictly in the applicant's provided facts. Never invent fake employers, metrics, or degrees; if a helpful number or detail is missing, insert a clear bracket prompt like [insert metric or project name].
4. For resumes, use clean ATS-friendly Markdown headings and concise impact bullets. If documentType is "cover_letter", leave resumeMarkdown as an empty string "". If documentType is "resume", leave coverLetterMarkdown as an empty string "".`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              resumeMarkdown: {
                type: Type.STRING,
                description: 'ATS-friendly Markdown resume/CV, or empty string if not requested.',
              },
              coverLetterMarkdown: {
                type: Type.STRING,
                description: 'Natural human-voiced Markdown cover letter, or empty string if not requested.',
              },
              clichesAvoided: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of generic robotic phrases or AI clichés stripped or avoided.',
              },
              personalizationTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 concrete suggestions for personal details the applicant should add before sending.',
              },
            },
            required: [
              'resumeMarkdown',
              'coverLetterMarkdown',
              'clichesAvoided',
              'personalizationTips',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 8. Malawi Syllabus Lesson Generator (Primary, Secondary, University)
  app.post('/api/study/lesson', async (req: Request, res: Response) => {
    try {
      const {
        tier = 'secondary',
        classLevel = 'Form 4 (MSCE Exam)',
        subject = 'Mathematics',
        topic = '',
      } = req.body as {
        tier?: string;
        classLevel?: string;
        subject?: string;
        topic?: string;
      };

      if (!topic.trim()) {
        res.status(400).json({ error: 'Please select or enter a syllabus topic.' });
        return;
      }

      const tierContext: Record<string, string> = {
        primary:
          'Malawi Primary School curriculum (Malawi Institute of Education / MANEB PSLCE standard). Use clear, encouraging, age-appropriate explanations with everyday Malawian examples.',
        secondary:
          'Malawi Secondary School curriculum (MANEB JCE / MSCE syllabus). Align strictly with exam expectations, definitions, formulas, and structured worked steps.',
        university:
          'Malawi University undergraduate/postgraduate standard (UNIMA, MUST, MUBAS, LUANAR, MZUNI). Provide rigorous theoretical clarity, formal derivations, and applied examples.',
      };

      const ai = createAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create a complete study lesson aligned with:
Curriculum Context: ${tierContext[tier] || tierContext.secondary}
Class / Year: ${classLevel}
Subject: ${subject}
Topic: ${topic.trim()}

Include clear learning objectives, a structured explanation in Markdown, 2 worked exam-style examples with step-by-step solutions, and 3 multiple-choice self-check quiz questions (4 options each, with correctIndex 0-3 and brief explanation).`,
        config: {
          systemInstruction:
            'You are Malawi AI Tutor, an expert Malawian educator across Primary (MIE/PSLCE), Secondary (JCE/MSCE), and University modules. Teach clearly, accurately, and practically.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topicTitle: { type: Type.STRING },
              levelLabel: { type: Type.STRING },
              objectives: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              lessonMarkdown: {
                type: Type.STRING,
                description: 'Detailed, well-structured lesson notes in Markdown with key formulas and examples.',
              },
              workedExamples: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    problem: { type: Type.STRING },
                    solution: { type: Type.STRING },
                  },
                  required: ['problem', 'solution'],
                },
              },
              quiz: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['topicTitle', 'levelLabel', 'objectives', 'lessonMarkdown', 'workedExamples', 'quiz'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 9. One-Click Maths & All-Subject Solver (Text + Optional Question Photo)
  app.post('/api/study/solve', async (req: Request, res: Response) => {
    try {
      const {
        question = '',
        subject = 'Auto-Detect (Any Subject)',
        level = 'Secondary (MSCE)',
        imageBase64,
        imageMimeType,
      } = req.body as {
        question?: string;
        subject?: string;
        level?: string;
        imageBase64?: string;
        imageMimeType?: string;
      };

      if (!question.trim() && !imageBase64) {
        res.status(400).json({ error: 'Enter a question or upload a photo of your problem.' });
        return;
      }

      const ai = createAiClient();
      const textPrompt = `Solve this student problem completely and accurately.
Education Level: ${level}
Requested Subject Hint: ${subject}
Problem Statement: ${question.trim() || 'See the attached problem image.'}

Show every logical or mathematical step clearly so a student preparing for PSLCE, JCE, MSCE, or University exams can follow and learn the method. Verify arithmetic carefully before finalizing.`;

      const contents =
        imageBase64 && imageMimeType
          ? {
              parts: [
                {
                  inlineData: {
                    mimeType: imageMimeType,
                    data: imageBase64,
                  },
                },
                { text: textPrompt },
              ],
            }
          : textPrompt;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction:
            'You are Malawi AI Master Solver for Mathematics and all school/university subjects. Double-check every calculation, equation, unit, and scientific/humanities fact before outputting.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subjectDetected: { type: Type.STRING },
              topicArea: { type: Type.STRING },
              finalAnswer: {
                type: Type.STRING,
                description: 'Concise final answer with units where applicable.',
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    expression: {
                      type: Type.STRING,
                      description: 'Equation, formula, or key working line for this step.',
                    },
                  },
                  required: ['stepNumber', 'title', 'explanation', 'expression'],
                },
              },
              examTip: {
                type: Type.STRING,
                description: 'Key exam rule, common pitfall to avoid, or memory aid.',
              },
              practiceCheck: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  answer: { type: Type.STRING },
                },
                required: ['question', 'answer'],
              },
            },
            required: ['subjectDetected', 'topicArea', 'finalAnswer', 'steps', 'examTip', 'practiceCheck'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware or static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Malawi AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
