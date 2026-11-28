import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  MALAWI_SYLLABUS,
  SAMPLE_SOLVER_PROBLEMS,
  SOLVER_SUBJECTS,
} from '../data/syllabus';
import {
  EducationTier,
  SolverResult,
  SyllabusLessonResult,
} from '../types/app';
import { MarkdownView } from './MarkdownView';

interface StudyViewProps {
  onSaveToLibrary: (
    title: string,
    content: string,
    category: 'Study Notes',
    formatLabel: string
  ) => void;
}

type StudyMode = 'syllabus' | 'solver';

export const StudyView: React.FC<StudyViewProps> = ({ onSaveToLibrary }) => {
  const [studyMode, setStudyMode] = useState<StudyMode>('syllabus');

  // Syllabus Explorer State
  const [tier, setTier] = useState<EducationTier>('secondary');
  const [classLevel, setClassLevel] = useState<string>(MALAWI_SYLLABUS.secondary.classes[3]);
  const [subject, setSubject] = useState<string>('Mathematics');
  const [topic, setTopic] = useState<string>(
    MALAWI_SYLLABUS.secondary.subjects.Mathematics[1]
  );
  const [isLoadingLesson, setIsLoadingLesson] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<SyllabusLessonResult | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [savedLesson, setSavedLesson] = useState(false);

  // One-Click Solver State
  const [solverSubject, setSolverSubject] = useState<string>('Auto-Detect (Any Subject)');
  const [solverLevel, setSolverLevel] = useState<string>('Secondary (JCE / MSCE)');
  const [question, setQuestion] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [solverError, setSolverError] = useState<string | null>(null);
  const [solution, setSolution] = useState<SolverResult | null>(null);
  const [showPracticeAnswer, setShowPracticeAnswer] = useState(false);
  const [copiedSolution, setCopiedSolution] = useState(false);
  const [savedSolution, setSavedSolution] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tierConfig = MALAWI_SYLLABUS[tier];
  const subjectNames = Object.keys(tierConfig.subjects);
  const topicList = tierConfig.subjects[subject] || [];

  const handleSelectTier = (nextTier: EducationTier) => {
    const cfg = MALAWI_SYLLABUS[nextTier];
    const firstSubject = Object.keys(cfg.subjects)[0];
    setTier(nextTier);
    setClassLevel(cfg.classes[cfg.classes.length - 1]);
    setSubject(firstSubject);
    setTopic(cfg.subjects[firstSubject][0] || '');
    setLessonError(null);
  };

  const handleSelectSubject = (nextSubject: string) => {
    setSubject(nextSubject);
    const list = tierConfig.subjects[nextSubject] || [];
    if (list.length > 0) setTopic(list[0]);
  };

  const handleGenerateLesson = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!topic.trim() || isLoadingLesson) return;

    setIsLoadingLesson(true);
    setLessonError(null);
    setQuizAnswers({});
    setSavedLesson(false);

    try {
      const response = await fetch('/api/study/lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier,
          classLevel,
          subject,
          topic: topic.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate syllabus lesson.');
      }
      setLesson(data as SyllabusLessonResult);
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : 'Lesson generation failed.');
    } finally {
      setIsLoadingLesson(false);
    }
  };

  const handleSaveLesson = () => {
    if (!lesson) return;
    const examplesMd = lesson.workedExamples
      .map((ex, i) => `### Worked Example ${i + 1}\n**Problem:** ${ex.problem}\n\n${ex.solution}`)
      .join('\n\n');
    const fullMd = `${lesson.lessonMarkdown}\n\n---\n\n${examplesMd}`;
    onSaveToLibrary(
      `${lesson.topicTitle} (${subject})`,
      fullMd,
      'Study Notes',
      lesson.levelLabel
    );
    setSavedLesson(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSolverError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(',')[1];
      setImagePreview(dataUrl);
      setImageBase64(base64);
      setImageMimeType(file.type);
      setSolverError(null);
    };
    reader.readAsDataURL(file);
  };

  const clearPhoto = () => {
    setImagePreview(null);
    setImageBase64(null);
    setImageMimeType(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const runSolver = async (
    overrideQuestion?: string,
    overrideSubject?: string
  ) => {
    const q = (overrideQuestion ?? question).trim();
    if (!q && !imageBase64) return;
    if (isSolving) return;

    if (overrideQuestion !== undefined) setQuestion(overrideQuestion);
    if (overrideSubject !== undefined) setSolverSubject(overrideSubject);

    setIsSolving(true);
    setSolverError(null);
    setShowPracticeAnswer(false);
    setSavedSolution(false);

    try {
      const response = await fetch('/api/study/solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          subject: overrideSubject ?? solverSubject,
          level: solverLevel,
          imageBase64,
          imageMimeType,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not solve problem.');
      }
      setSolution(data as SolverResult);
    } catch (err) {
      setSolverError(err instanceof Error ? err.message : 'Solver failed.');
    } finally {
      setIsSolving(false);
    }
  };

  const formatSolutionMarkdown = (sol: SolverResult) => {
    const stepsMd = sol.steps
      .map(
        (s) =>
          `### Step ${s.stepNumber}: ${s.title}\n${s.explanation}\n\n\`${s.expression}\``
      )
      .join('\n\n');
    return `**Final Answer:** ${sol.finalAnswer}\n\n${stepsMd}\n\n---\n\n**Exam Tip:** ${sol.examTip}`;
  };

  const handleCopySolution = async () => {
    if (!solution) return;
    await navigator.clipboard.writeText(formatSolutionMarkdown(solution));
    setCopiedSolution(true);
    setTimeout(() => setCopiedSolution(false), 1800);
  };

  const handleSaveSolution = () => {
    if (!solution) return;
    onSaveToLibrary(
      `${solution.subjectDetected}: ${solution.topicArea}`,
      formatSolutionMarkdown(solution),
      'Study Notes',
      'Worked Solution'
    );
    setSavedSolution(true);
  };

  return (
    <div className="space-y-5">
      {/* Study Hub Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Malawi Study Hub
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Primary, Secondary (JCE/MSCE) &amp; University syllabus + One-Click Maths &amp; Subject Solver
          </p>
        </div>

        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setStudyMode('syllabus')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              studyMode === 'syllabus'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Malawi Syllabus
          </button>
          <button
            type="button"
            onClick={() => setStudyMode('solver')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              studyMode === 'solver'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            One-Click Solver
          </button>
        </div>
      </div>

      {studyMode === 'syllabus' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Syllabus Selector */}
          <form
            onSubmit={handleGenerateLesson}
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Education Level
              </label>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'primary', label: 'Primary' },
                    { id: 'secondary', label: 'Secondary' },
                    { id: 'university', label: 'University' },
                  ] as Array<{ id: EducationTier; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTier(t.id)}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      tier === t.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {tierConfig.curriculumNote}
              </p>
            </div>

            <div>
              <label
                htmlFor="study-class"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Class / Year
              </label>
              <select
                id="study-class"
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {tierConfig.classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="study-subject"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Subject / Module
              </label>
              <select
                id="study-subject"
                value={subject}
                onChange={(e) => handleSelectSubject(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {subjectNames.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Syllabus Topics
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {topicList.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTopic(t)}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                      topic === t
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="study-topic"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Selected or Custom Topic
              </label>
              <input
                id="study-topic"
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Type any topic from the Malawi syllabus..."
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={!topic.trim() || isLoadingLesson}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <BookOpen className="h-4 w-4" />
              <span>{isLoadingLesson ? 'Preparing Lesson...' : 'Learn Topic & Practice'}</span>
            </button>
          </form>

          {/* Right Lesson & Quiz Reader */}
          <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
            {lessonError && (
              <div
                role="alert"
                className="m-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {lessonError}
              </div>
            )}

            {isLoadingLesson ? (
              <div className="p-6 sm:p-8 space-y-4">
                <div className="h-7 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                <div className="pt-4 space-y-2.5">
                  <div className="h-3.5 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                </div>
              </div>
            ) : !lesson ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <BookOpen className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                  Malawi Curriculum Study Notes
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Pick Primary (Std 1–8), Secondary (JCE / MSCE), or University on the left, choose
                  a subject and topic, and generate structured notes, worked examples, and a quick
                  self-check quiz.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{lesson.levelLabel}</span>
                    <span aria-hidden="true" className="mx-1.5">
                      ·
                    </span>
                    <span>{subject}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveLesson}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                  >
                    {savedLesson ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                    ) : (
                      <BookmarkPlus className="h-3.5 w-3.5" />
                    )}
                    <span>{savedLesson ? 'Saved Offline' : 'Save Notes'}</span>
                  </button>
                </div>

                <div className="p-5 sm:p-8 space-y-6">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
                      {lesson.topicTitle}
                    </h2>
                    {lesson.objectives.length > 0 && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Learning Objectives
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {lesson.objectives.map((obj, idx) => (
                            <li key={idx}>{obj}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <MarkdownView content={lesson.lessonMarkdown} />

                  {/* Worked Exam Examples */}
                  {lesson.workedExamples.length > 0 && (
                    <div className="border-t border-slate-200 pt-6 space-y-4 dark:border-slate-800">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Worked Examples
                      </h3>
                      {lesson.workedExamples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                        >
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Example {idx + 1}: {ex.problem}
                          </p>
                          <div className="mt-2.5">
                            <MarkdownView content={ex.solution} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Interactive Self-Check Quiz */}
                  {lesson.quiz.length > 0 && (
                    <div className="border-t border-slate-200 pt-6 space-y-4 dark:border-slate-800">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Quick Self-Check Quiz
                      </h3>
                      <div className="space-y-4">
                        {lesson.quiz.map((q, qIdx) => {
                          const picked = quizAnswers[qIdx];
                          const answered = picked !== undefined;
                          const isCorrect = picked === q.correctIndex;

                          return (
                            <div
                              key={qIdx}
                              className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                            >
                              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                {qIdx + 1}. {q.question}
                              </p>
                              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {q.options.map((opt, optIdx) => {
                                  const chosen = picked === optIdx;
                                  const correct = optIdx === q.correctIndex;
                                  let btnStyle =
                                    'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300';
                                  if (answered) {
                                    if (correct) {
                                      btnStyle =
                                        'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200';
                                    } else if (chosen && !correct) {
                                      btnStyle =
                                        'border-red-400 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200';
                                    }
                                  }

                                  return (
                                    <button
                                      key={optIdx}
                                      type="button"
                                      onClick={() =>
                                        setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                                      }
                                      className={`min-h-[42px] rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${btnStyle}`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>

                              {answered && (
                                <div className="mt-3 flex items-start gap-2 text-xs leading-relaxed">
                                  {isCorrect ? (
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                                  )}
                                  <p className="text-slate-600 dark:text-slate-300">
                                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                                      {isCorrect ? 'Correct. ' : 'Not quite. '}
                                    </span>
                                    {q.explanation}
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* One-Click Maths & All-Subject Solver */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSolver();
            }}
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5"
          >
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                One-Click Maths &amp; Subject Solver
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Type any equation or question—or upload a photo—for instant step-by-step solutions
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="solver-level"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Level
                </label>
                <select
                  id="solver-level"
                  value={solverLevel}
                  onChange={(e) => setSolverLevel(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="Primary (PSLCE)">Primary (PSLCE)</option>
                  <option value="Secondary (JCE / MSCE)">Secondary (JCE / MSCE)</option>
                  <option value="University">University</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="solver-subject"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Subject
                </label>
                <select
                  id="solver-subject"
                  value={solverSubject}
                  onChange={(e) => setSolverSubject(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {SOLVER_SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="solver-question"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Question or Equation
              </label>
              <textarea
                id="solver-question"
                rows={4}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Paste any Maths, Physics, Chemistry, Biology, Accounting, or Essay question..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* Question Photo Upload */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
                id="solver-photo-upload"
              />
              {imagePreview ? (
                <div className="relative rounded-xl border border-slate-200 p-2 dark:border-slate-700">
                  <img
                    src={imagePreview}
                    alt="Uploaded problem"
                    className="max-h-40 w-full rounded-lg object-contain bg-slate-50 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={clearPhoto}
                    aria-label="Remove uploaded photo"
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="solver-photo-upload"
                  className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>Upload / Snap Problem Photo (Optional)</span>
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={(!question.trim() && !imageBase64) || isSolving}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" />
              <span>{isSolving ? 'Solving Step-by-Step...' : 'Solve in One Click'}</span>
            </button>

            {/* One-Click Sample Problems */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                One-Click Example Problems
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SAMPLE_SOLVER_PROBLEMS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    disabled={isSolving}
                    onClick={() => runSolver(sample.prompt, sample.subject)}
                    className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Right Step-by-Step Solution Output */}
          <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            {solverError && (
              <div
                role="alert"
                className="m-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {solverError}
              </div>
            )}

            {isSolving ? (
              <div className="p-6 sm:p-8 space-y-4">
                <div className="h-16 w-full animate-pulse rounded-xl bg-blue-50 dark:bg-blue-950/30" />
                <div className="h-20 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-20 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
              </div>
            ) : !solution ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <Calculator className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                  Ready for any Maths or Subject problem
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Enter a problem, snap a textbook photo, or tap any one-click example on the left
                  to get verified step-by-step working and a practice check.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {solution.subjectDetected}
                    </span>
                    <span aria-hidden="true" className="mx-1.5">
                      ·
                    </span>
                    <span>{solution.topicArea}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopySolution}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {copiedSolution ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedSolution ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSolution}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                    >
                      {savedSolution ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      )}
                      <span>{savedSolution ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 sm:p-7 space-y-6">
                  {/* Final Answer Box */}
                  <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
                    <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                      Final Answer
                    </p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-900 dark:text-slate-50">
                      {solution.finalAnswer}
                    </p>
                  </div>

                  {/* Numbered Step-by-Step Working */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Step-by-Step Solution
                    </h3>
                    {solution.steps.map((step) => (
                      <div
                        key={step.stepNumber}
                        className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Step {step.stepNumber}: {step.title}
                        </p>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {step.explanation}
                        </p>
                        {step.expression && (
                          <div className="mt-2.5 overflow-x-auto rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                            {step.expression}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Exam Tip & Practice Check */}
                  <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2 dark:border-slate-800">
                    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Exam Tip
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {solution.examTip}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Try a Similar Question
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {solution.practiceCheck.question}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowPracticeAnswer(!showPracticeAnswer)}
                        className="mt-2 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {showPracticeAnswer ? 'Hide Answer' : 'Reveal Answer'}
                      </button>
                      {showPracticeAnswer && (
                        <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                          {solution.practiceCheck.answer}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
