import { clsx } from 'clsx'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Lock,
  RotateCcw,
  Send,
  Shuffle,
  Trophy,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAssessment, useSubmitAssessment } from '../api/queries'
import type { Assessment, AssessmentResult } from '../api/types'
import { OeeGauge } from '../components/OeeGauge'
import { useToast } from '../components/toast-context'
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar } from '../components/ui'
import { formatNumber } from '../lib/format'

const optionLetters = ['A', 'B', 'C', 'D', 'E', 'F']

/** Course tests go back to their course; a final exam goes back to its path. */
function backLink(assessment: Assessment) {
  return assessment.courseSlug
    ? { to: `/courses/${assessment.courseSlug}`, label: 'Back to the course' }
    : { to: `/academy/${assessment.pathSlug}`, label: 'Back to the path' }
}

export function AssessmentPage() {
  const { assessmentId = '' } = useParams()
  const assessmentQuery = useAssessment(assessmentId)
  const submitAssessment = useSubmitAssessment(assessmentId)
  const toast = useToast()
  // Keyed by question id; values are indexes into the options as the server sent them (already shuffled).
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [validation, setValidation] = useState<string | null>(null)

  const assessment = assessmentQuery.data

  const answeredCount = assessment ? assessment.questions.filter((q) => answers[q.id] !== undefined).length : 0

  if (assessmentQuery.isLoading || assessmentQuery.isFetching) {
    return <LoadingState label="Preparing the assessment…" />
  }

  if (assessmentQuery.isError || !assessment) {
    return (
      <ErrorState
        title="Assessment not found"
        message={assessmentQuery.error instanceof Error ? assessmentQuery.error.message : undefined}
        onRetry={() => void assessmentQuery.refetch()}
      />
    )
  }

  const result = submitAssessment.data

  function selectAnswer(questionId: string, optionIndex: number) {
    setValidation(null)
    setAnswers((current) => ({ ...current, [questionId]: optionIndex }))
  }

  function handleSubmit() {
    if (!assessment) return
    if (answeredCount !== assessment.questions.length) {
      setValidation(`Answer every question (${answeredCount}/${assessment.questions.length}).`)
      return
    }

    const payload = assessment.questions.map((q) => ({ questionId: q.id, selectedIndex: answers[q.id] ?? -1 }))
    submitAssessment.mutate({ attemptToken: assessment.attemptToken, answers: payload }, {
      onSuccess: (value) =>
        toast.push(value.passed ? 'Assessment passed' : 'Assessment completed', {
          tone: value.passed ? 'success' : 'info',
          description: `Score: ${value.score}% · ${value.correctAnswers}/${value.totalQuestions} correct.`,
        }),
      onError: (error) =>
        toast.push('Could not submit the assessment', {
          tone: 'error',
          description: error instanceof Error ? error.message : undefined,
        }),
    })
  }

  function retry() {
    submitAssessment.reset()
    setAnswers({})
    setValidation(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    // A new attempt draws a new set of questions.
    void assessmentQuery.refetch()
  }

  return (
    <div className="space-y-5">
      <Link
        to={backLink(assessment).to}
        className="inline-flex items-center gap-2 text-xs font-medium text-mist-500 hover:text-mist-100"
      >
        <ArrowLeft className="size-3.5" />
        {backLink(assessment).label}
      </Link>

      <PageHeader
        eyebrow={assessment.isFinalExam ? `Final exam · ${assessment.pathTitle}` : 'Assessment'}
        title={assessment.title}
        description={assessment.description}
        actions={
          <div className="flex flex-wrap gap-2">
            <span className="chip border-amber-400/20 bg-amber-400/[0.06] text-amber-200">
              <Trophy className="size-3.5" />
              Passing score {formatNumber(assessment.passingScore)}%
            </span>
            {assessment.locked ? null : (
              <span className="chip border-white/10 bg-white/[0.03] text-mist-300">
                <Shuffle className="size-3.5" />
                {assessment.questions.length} of {assessment.questionBankSize} questions
              </span>
            )}
          </div>
        }
      />

      {assessment.locked ? (
        <section className="panel p-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-mist-50">
            <Lock className="size-4 text-amber-300" /> Exam locked
          </p>
          <p className="mt-2 text-sm text-mist-300">
            The final exam opens once you pass the assessment of every course in the path. Still pending:
          </p>
          <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-mist-100">
            {assessment.pendingCourses.map((course) => (
              <li key={course}>{course}</li>
            ))}
          </ul>
          <Link to={`/academy/${assessment.pathSlug}`} className="btn-secondary mt-4">
            Go to the path
          </Link>
        </section>
      ) : result ? (
        <ResultView assessment={assessment} result={result} onRetry={retry} />
      ) : assessment.questions.length === 0 ? (
        <EmptyState title="The assessment has no questions" />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4">
            {assessment.questions.map((question, questionIndex) => {
              const selected = answers[question.id]
              return (
                <section key={question.id} className="panel p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] font-mono text-xs font-semibold text-glow-soft">
                      {String(questionIndex + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-6 text-mist-100">{question.prompt}</p>
                      <div className="mt-3 space-y-2" role="radiogroup" aria-label={`Question ${questionIndex + 1}`}>
                        {question.options.map((option, optionIndex) => {
                          const isSelected = selected === optionIndex
                          return (
                            <button
                              key={`${question.id}-${optionIndex}`}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => selectAnswer(question.id, optionIndex)}
                              className={clsx(
                                'flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition',
                                isSelected
                                  ? 'border-glow/50 bg-glow/[0.08] text-mist-50'
                                  : 'border-white/[0.07] bg-white/[0.015] text-mist-300 hover:border-white/15 hover:bg-white/[0.04]',
                              )}
                            >
                              <span
                                className={clsx(
                                  'flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold',
                                  isSelected
                                    ? 'border-glow/50 bg-glow text-ink-950'
                                    : 'border-white/10 bg-white/[0.03] text-mist-500',
                                )}
                              >
                                {optionLetters[optionIndex] ?? optionIndex + 1}
                              </span>
                              <span className="min-w-0">{option}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              )
            })}
          </div>

          <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
            <section className="panel p-5">
              <p className="eyebrow">Progress</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-mist-50">
                {answeredCount}
                <span className="text-sm text-mist-500"> / {assessment.questions.length}</span>
              </p>
              <ProgressBar
                value={(answeredCount / assessment.questions.length) * 100}
                showLabel
                className="mt-3"
                tone={answeredCount === assessment.questions.length ? 'emerald' : 'glow'}
              />
              <div className="mt-4 space-y-2 border-t border-white/[0.05] pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-mist-500">Passing score</span>
                  <span className="font-mono text-mist-100">{formatNumber(assessment.passingScore)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-mist-500">Suggested time</span>
                  <span className="font-mono text-mist-100">{formatNumber(assessment.timeLimitMinutes)} min</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-mist-500">Previous attempts</span>
                  <span className="font-mono text-mist-100">{assessment.previousAttempts}</span>
                </div>
              </div>

              {validation ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2.5 text-xs text-amber-200">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  {validation}
                </div>
              ) : null}

              <button
                type="button"
                className="btn-primary mt-4 w-full"
                onClick={handleSubmit}
                disabled={submitAssessment.isPending}
              >
                <Send className="size-4" />
                {submitAssessment.isPending ? 'Grading…' : 'Submit answers'}
              </button>
              <p className="mt-3 flex items-start gap-1.5 text-xs leading-5 text-mist-500">
                <CircleHelp className="mt-0.5 size-3.5 shrink-0" />
                Each attempt draws different questions from the bank. Solutions are shown once you pass or from attempt{' '}
                {assessment.revealAfterAttempts}.
              </p>
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}

function ResultView({
  assessment,
  result,
  onRetry,
}: {
  assessment: Assessment
  result: AssessmentResult
  onRetry: () => void
}) {
  const attemptsLeftToReveal = Math.max(0, result.revealAfterAttempts - result.attemptNumber)
  const letterOf = (_questionId: string, optionIndex: number) =>
    optionLetters[optionIndex] ? `${optionLetters[optionIndex]}. ` : ''

  return (
    <div className="space-y-4">
      <section
        className={clsx(
          'panel flex flex-col items-center gap-5 p-6 sm:flex-row sm:items-center',
          result.passed ? 'border-emerald-400/20' : 'border-rose-400/20',
        )}
      >
        <OeeGauge value={result.score} size={140} label="Score" />
        <div className="flex-1 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            {result.passed ? (
              <span className="chip border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                <CheckCircle2 className="size-3.5" /> Assessment passed
              </span>
            ) : (
              <span className="chip border-rose-400/25 bg-rose-400/10 text-rose-300">
                <XCircle className="size-3.5" /> Not passed
              </span>
            )}
            <span className="chip border-white/10 bg-white/[0.03] text-mist-300">Minimum {assessment.passingScore}%</span>
            <span className="chip border-white/10 bg-white/[0.03] text-mist-300">Attempt {result.attemptNumber}</span>
          </div>
          <h2 className="mt-3 text-xl font-semibold text-mist-50">
            {result.passed ? 'Good job.' : 'Not yet.'}
          </h2>
          <p className="mt-1 text-sm text-mist-500">
            {result.correctAnswers} of {result.totalQuestions} answers correct.{' '}
            {result.solutionsRevealed
              ? 'Review the explanations before moving on.'
              : `Review the course lessons and try again: the next attempt will have different questions. Solutions will be shown once you pass${
                  attemptsLeftToReveal > 0
                    ? ` or in ${attemptsLeftToReveal} ${attemptsLeftToReveal === 1 ? 'attempt' : 'attempts'}`
                    : ''
                }.`}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            <button type="button" className="btn-secondary" onClick={onRetry}>
              <RotateCcw className="size-4" />
              New attempt
            </button>
            <Link to={backLink(assessment).to} className="btn-ghost">
              {backLink(assessment).label}
            </Link>
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {result.results.map((questionResult, index) => {
          const question = assessment.questions.find((item) => item.id === questionResult.questionId)
          const options = question?.options ?? []
          return (
            <section key={questionResult.questionId} className="panel p-5">
              <div className="flex items-start gap-3">
                <span
                  className={clsx(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg border',
                    questionResult.correct
                      ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                      : 'border-rose-400/25 bg-rose-400/10 text-rose-300',
                  )}
                >
                  {questionResult.correct ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-mist-100">
                    {index + 1}. {question?.prompt ?? questionResult.prompt}
                  </p>
                  <div className="mt-3 space-y-1.5 text-xs">
                    {questionResult.selectedIndex >= 0 ? (
                      <p className={questionResult.correct ? 'text-emerald-300' : 'text-rose-300'}>
                        Your answer: {letterOf(questionResult.questionId, questionResult.selectedIndex)}
                        {options[questionResult.selectedIndex] ?? `Option ${questionResult.selectedIndex + 1}`}
                      </p>
                    ) : (
                      <p className="text-mist-500">No answer.</p>
                    )}
                    {!questionResult.correct && questionResult.correctIndex != null ? (
                      <p className="text-emerald-300">
                        Correct answer: {letterOf(questionResult.questionId, questionResult.correctIndex)}
                        {options[questionResult.correctIndex] ?? `Option ${questionResult.correctIndex + 1}`}
                      </p>
                    ) : null}
                  </div>
                  {questionResult.explanation ? (
                    <div className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-mist-500">Explanation</p>
                      <p className="mt-1 text-xs leading-5 text-mist-300">{questionResult.explanation}</p>
                    </div>
                  ) : !questionResult.correct ? (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-mist-500">
                      <Lock className="size-3.5" /> Solution hidden until you pass or use up your practice attempts.
                    </p>
                  ) : null}
                </div>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
