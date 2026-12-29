import { createBrowserRouter } from 'react-router-dom'
import { GuestOnly, RequireAuth } from './auth/guards'
import { AppShell } from './components/Layout'
import { FullScreenLoader } from './components/ui'
import { RouteErrorPage } from './pages/RouteErrorPage'

export const router = createBrowserRouter([
  {
    path: '/login',
    // Shown while a lazily loaded route chunk arrives on the first page load.
    hydrateFallbackElement: <FullScreenLoader />,
    errorElement: <RouteErrorPage />,
    lazy: async () => {
      const { LoginPage } = await import('./pages/LoginPage')
      return {
        Component: () => (
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        ),
      }
    },
  },
  {
    path: '/',
    hydrateFallbackElement: <FullScreenLoader />,
    errorElement: <RouteErrorPage />,
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('./pages/DashboardPage')).DashboardPage }),
      },
      {
        path: 'tutorial',
        lazy: async () => ({ Component: (await import('./pages/TutorialPage')).TutorialPage }),
      },
      {
        path: 'simulators',
        lazy: async () => ({ Component: (await import('./pages/SimulatorsHubPage')).SimulatorsHubPage }),
      },
      {
        path: 'simulators/:slug',
        lazy: async () => ({ Component: (await import('./pages/SimulatorPage')).SimulatorPage }),
      },
      {
        path: 'academy',
        lazy: async () => ({ Component: (await import('./pages/AcademyPage')).AcademyPage }),
      },
      {
        path: 'academy/:pathSlug',
        lazy: async () => ({ Component: (await import('./pages/PathPage')).PathPage }),
      },
      {
        path: 'courses/:courseSlug',
        lazy: async () => ({ Component: (await import('./pages/CoursePage')).CoursePage }),
      },
      {
        path: 'lessons/:lessonId',
        lazy: async () => ({ Component: (await import('./pages/LessonPage')).LessonPage }),
      },
      {
        path: 'assessments/:assessmentId',
        lazy: async () => ({ Component: (await import('./pages/AssessmentPage')).AssessmentPage }),
      },
      {
        path: 'machines',
        lazy: async () => ({ Component: (await import('./pages/MachinesPage')).MachinesPage }),
      },
      {
        path: 'machines/:machineId',
        lazy: async () => ({ Component: (await import('./pages/MachinePage')).MachinePage }),
      },
      {
        path: 'simulations',
        lazy: async () => ({ Component: (await import('./pages/SimulationsPage')).SimulationsPage }),
      },
      {
        path: 'challenges',
        lazy: async () => ({ Component: (await import('./pages/ChallengesPage')).ChallengesPage }),
      },
      {
        path: 'lab',
        lazy: async () => ({ Component: (await import('./pages/LabPage')).LabPage }),
      },
      {
        path: 'class',
        lazy: async () => ({ Component: (await import('./pages/ClassPage')).ClassPage }),
      },
      {
        path: 'class/:studentId',
        lazy: async () => ({ Component: (await import('./pages/ClassStudentPage')).ClassStudentPage }),
      },
      {
        path: 'progress',
        lazy: async () => ({ Component: (await import('./pages/ProgressPage')).ProgressPage }),
      },
      {
        path: '*',
        lazy: async () => ({ Component: (await import('./pages/NotFoundPage')).NotFoundPage }),
      },
    ],
  },
])
