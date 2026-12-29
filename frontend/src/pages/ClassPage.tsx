import { ArrowRight, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useClassStudents } from '../api/queries'
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar } from '../components/ui'
import { formatNumber, relativeTime } from '../lib/format'

/** Instructor overview: one row per learner with the indicators that matter for follow-up. */
export function ClassPage() {
  const studentsQuery = useClassStudents()

  if (studentsQuery.isLoading) return <LoadingState label="Loading the class…" />
  if (studentsQuery.isError || !studentsQuery.data) {
    return (
      <ErrorState
        message={studentsQuery.error instanceof Error ? studentsQuery.error.message : undefined}
        onRetry={() => void studentsQuery.refetch()}
      />
    )
  }

  const students = studentsQuery.data
  // Measured against when the data was fetched, so the render stays pure.
  const fetchedAt = studentsQuery.dataUpdatedAt
  const active = students.filter(
    (s) => s.lastActivityAt && fetchedAt - new Date(s.lastActivityAt).getTime() < 7 * 24 * 3600 * 1000,
  ).length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="My class"
        description="Each student's progress in the academy, the plant and the challenges. Open a student to see the details."
        actions={
          <span className="chip border-white/10 bg-white/[0.03] text-mist-300">
            <Users className="size-3.5" /> {students.length} students · {active} active this week
          </span>
        }
      />

      {students.length === 0 ? (
        <EmptyState title="No students yet" description="They will appear here as soon as they sign up." />
      ) : (
        <section className="panel overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/[0.06] text-xs uppercase tracking-wider text-mist-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Student</th>
                <th className="px-3 py-3 font-semibold">Lessons</th>
                <th className="px-3 py-3 font-semibold">Assessments</th>
                <th className="px-3 py-3 font-semibold">Orders</th>
                <th className="px-3 py-3 font-semibold">Challenges</th>
                <th className="px-3 py-3 font-semibold">Best final OEE</th>
                <th className="px-3 py-3 font-semibold">Last activity</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {students.map((student) => {
                const pct = student.totalLessons > 0 ? (student.lessonsCompleted / student.totalLessons) * 100 : 0
                return (
                  <tr key={student.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-mist-100">{student.displayName}</p>
                      <p className="text-xs text-mist-500">{student.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-mono text-mist-100">
                        {student.lessonsCompleted}/{student.totalLessons}
                      </p>
                      <ProgressBar value={pct} className="mt-1 w-24" />
                    </td>
                    <td className="px-3 py-3 font-mono text-mist-100">{student.assessmentsPassed}</td>
                    <td className="px-3 py-3 font-mono text-mist-100">{student.sessionsCompleted}</td>
                    <td className="px-3 py-3 font-mono text-mist-100">
                      {student.challengesPassed}/{student.totalChallenges}
                    </td>
                    <td className="px-3 py-3 font-mono text-mist-100">
                      {student.bestFinalOeePct > 0 ? `${formatNumber(student.bestFinalOeePct, 1)} %` : '—'}
                    </td>
                    <td className="px-3 py-3 text-xs text-mist-300">{relativeTime(student.lastActivityAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link to={`/class/${student.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-glow-soft hover:underline">
                        See details <ArrowRight className="size-3.5" />
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
