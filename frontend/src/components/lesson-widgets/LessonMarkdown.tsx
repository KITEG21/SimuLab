import { createContext, Suspense, useContext, useMemo } from 'react'
import type { LessonTaskCheck } from '../../api/types'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { findSimulator } from '../../simulators/registry'
import { LoadingState } from '../ui'
import { CuttingCalculator } from './CuttingCalculator'
import { Diagram } from './Diagram'
import { ExerciseWidget } from './ExerciseWidget'
import { GcodeViewer } from './GcodeViewer'
import { taskId } from './lessonTasks'

interface TaskState {
  solved: ReadonlySet<string>
  /** Sends an answer (a number, or the program of a G-code objective) to the server. Absent outside a lesson. */
  onCheck?: (id: string, answer: string | null) => Promise<LessonTaskCheck>
}

const noTasks: TaskState = { solved: new Set() }

// Context instead of props so the markdown components stay stable and widgets keep their state across renders.
const TaskContext = createContext<TaskState>(noTasks)

/**
 * Lessons are plain Markdown stored in the database. An interactive widget is embedded with a
 * fenced block whose language is `widget`; the first line is the widget name and the rest is its payload:
 *
 *     ```widget
 *     gcode-viewer
 *     G00 X0 Y0
 *     ```
 *
 * `exercise` blocks and G-code viewers with an `@objective` are tasks the learner must solve (see lessonTasks).
 */
function WidgetBlock({ body }: { body: string }) {
  const tasks = useContext(TaskContext)
  const [name = '', ...rest] = body.trim().split(/\r?\n/)
  const payload = rest.join('\n')
  const id = taskId(body)

  switch (name.trim()) {
    case 'gcode-viewer':
      return (
        <GcodeViewer
          initialProgram={payload}
          solved={tasks.solved.has(id)}
          onCheck={tasks.onCheck ? (program) => tasks.onCheck!(id, program) : undefined}
        />
      )
    case 'cutting-calculator':
      return <CuttingCalculator />
    case 'diagram':
      return <Diagram name={payload.trim()} />
    case 'exercise':
      return (
        <ExerciseWidget
          payload={payload}
          solved={tasks.solved.has(id)}
          onCheck={tasks.onCheck ? (answer) => tasks.onCheck!(id, answer) : undefined}
        />
      )
    case 'simulator': {
      const Engine = findSimulator(payload.trim())?.component
      if (!Engine) return <p className="text-sm text-amber-300">Simulator “{payload.trim()}” is not available.</p>
      return (
        <div className="not-prose @container my-6">
          <Suspense fallback={<LoadingState label="Loading simulator…" />}>
            <Engine />
          </Suspense>
        </div>
      )
    }
    default:
      return <p className="text-sm text-amber-300">Widget desconocido: {name}</p>
  }
}

const components: Components = {
  // `pre` wraps fenced blocks; widgets must not inherit its code styling.
  pre({ children, node }) {
    const child = node?.children?.[0]
    if (child && child.type === 'element' && child.tagName === 'code') {
      const className = String(child.properties?.className ?? '')
      if (className.includes('language-widget')) {
        const text = child.children.map((c) => ('value' in c ? String(c.value) : '')).join('')
        return <WidgetBlock body={text} />
      }
    }
    return <pre>{children}</pre>
  },
}

export function LessonMarkdown({
  content,
  solved,
  onCheck,
}: {
  content: string
  solved?: ReadonlySet<string>
  onCheck?: (id: string, answer: string | null) => Promise<LessonTaskCheck>
}) {
  const tasks = useMemo<TaskState>(() => ({ solved: solved ?? noTasks.solved, onCheck }), [solved, onCheck])

  return (
    <TaskContext.Provider value={tasks}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </TaskContext.Provider>
  )
}
