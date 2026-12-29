import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useClassStudentProgress } from '../api/queries'
import { ErrorState, LoadingState } from '../components/ui'
import { ProgressView } from './ProgressPage'

/** A learner's full progress, as the instructor sees it (read-only). */
export function ClassStudentPage() {
  const { studentId = '' } = useParams()
  const progressQuery = useClassStudentProgress(studentId)

  if (progressQuery.isLoading) return <LoadingState label="Cargando el progreso del alumno…" />
  if (progressQuery.isError || !progressQuery.data) {
    return (
      <ErrorState
        title="Alumno no encontrado"
        message={progressQuery.error instanceof Error ? progressQuery.error.message : undefined}
        onRetry={() => void progressQuery.refetch()}
      />
    )
  }

  const progress = progressQuery.data
  return (
    <div className="space-y-4">
      <Link to="/class" className="inline-flex items-center gap-2 text-xs font-medium text-mist-500 hover:text-mist-100">
        <ArrowLeft className="size-3.5" /> Mi clase
      </Link>
      <ProgressView
        progress={progress}
        eyebrow="Alumno"
        title={progress.displayName}
        description={`${progress.email} · Vista de solo lectura para el profesor.`}
      />
    </div>
  )
}
