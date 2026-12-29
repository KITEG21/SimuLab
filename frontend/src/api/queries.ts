import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './endpoints'
import type { AssessmentAnswer, StartSimulationInput } from './types'

export const queryKeys = {
  dashboard: ['dashboard'] as const,
  progress: ['progress'] as const,
  paths: ['paths'] as const,
  path: (slug: string) => ['paths', slug] as const,
  course: (slug: string) => ['courses', slug] as const,
  lesson: (id: string) => ['lessons', id] as const,
  assessment: (id: string) => ['assessments', id] as const,
  machines: ['machines'] as const,
  machine: (id: string) => ['machines', id] as const,
  machineEvents: (id: string) => ['machines', id, 'events'] as const,
  machineAlarms: (id: string) => ['machines', id, 'alarms'] as const,
  machineDowntimes: (id: string) => ['machines', id, 'downtimes'] as const,
  machineOeeHistory: (id: string) => ['machines', id, 'oee-history'] as const,
  sessions: ['simulations'] as const,
  session: (id: string) => ['simulations', id] as const,
  challenges: ['challenges'] as const,
  challengeMetrics: ['challenges', 'metrics'] as const,
  challengeAttempts: ['challenges', 'attempts'] as const,
  lab: ['lab'] as const,
}

export function useDashboard() {
  return useQuery({ queryKey: queryKeys.dashboard, queryFn: api.dashboard })
}

export function useClassStudents() {
  return useQuery({ queryKey: ['class', 'students'], queryFn: api.classStudents, refetchInterval: 30_000 })
}

export function useClassStudentProgress(studentId: string) {
  return useQuery({
    queryKey: ['class', 'students', studentId],
    queryFn: () => api.classStudentProgress(studentId),
    enabled: Boolean(studentId),
  })
}

export function useProgress() {
  return useQuery({ queryKey: queryKeys.progress, queryFn: api.progress })
}

export function usePaths() {
  return useQuery({ queryKey: queryKeys.paths, queryFn: api.paths })
}

export function usePath(slug: string) {
  return useQuery({ queryKey: queryKeys.path(slug), queryFn: () => api.path(slug), enabled: Boolean(slug) })
}

export function useCourse(slug: string) {
  return useQuery({ queryKey: queryKeys.course(slug), queryFn: () => api.course(slug), enabled: Boolean(slug) })
}

export function useLesson(id: string) {
  return useQuery({ queryKey: queryKeys.lesson(id), queryFn: () => api.lesson(id), enabled: Boolean(id) })
}

/**
 * Every fetch draws a new random set of questions, so the draw must not change while the learner answers:
 * no background refetches, and nothing cached between visits.
 */
export function useAssessment(id: string) {
  return useQuery({
    queryKey: queryKeys.assessment(id),
    queryFn: () => api.assessment(id),
    enabled: Boolean(id),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useMachines() {
  return useQuery({
    queryKey: queryKeys.machines,
    queryFn: api.machines,
    refetchInterval: 15_000,
  })
}

export function useMachine(id: string) {
  return useQuery({
    queryKey: queryKeys.machine(id),
    queryFn: () => api.machine(id),
    enabled: Boolean(id),
    refetchInterval: 10_000,
  })
}

export function useMachineEvents(id: string, take = 60) {
  return useQuery({
    queryKey: queryKeys.machineEvents(id),
    queryFn: () => api.machineEvents(id, take),
    enabled: Boolean(id),
  })
}

export function useMachineAlarms(id: string) {
  return useQuery({
    queryKey: queryKeys.machineAlarms(id),
    queryFn: () => api.machineAlarms(id),
    enabled: Boolean(id),
  })
}

export function useMachineDowntimes(id: string) {
  return useQuery({
    queryKey: queryKeys.machineDowntimes(id),
    queryFn: () => api.machineDowntimes(id),
    enabled: Boolean(id),
    refetchInterval: 10_000,
  })
}

export function useClassifyDowntime(machineId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ downtimeId, reasonCode }: { downtimeId: string; reasonCode: string }) =>
      api.classifyDowntime(machineId, downtimeId, reasonCode),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.machineDowntimes(machineId) }),
  })
}

export function useMachineOeeHistory(id: string) {
  return useQuery({
    queryKey: queryKeys.machineOeeHistory(id),
    queryFn: () => api.machineOeeHistory(id),
    enabled: Boolean(id),
  })
}

export function useSessions() {
  return useQuery({ queryKey: queryKeys.sessions, queryFn: api.sessions })
}

export function useSession(id: string) {
  return useQuery({
    queryKey: queryKeys.session(id),
    queryFn: () => api.session(id),
    enabled: Boolean(id),
    refetchInterval: 8_000,
  })
}

export function useChallenges() {
  return useQuery({ queryKey: queryKeys.challenges, queryFn: api.challenges })
}

export function useChallengeMetrics() {
  return useQuery({ queryKey: queryKeys.challengeMetrics, queryFn: api.challengeMetrics })
}

export function useChallengeAttempts() {
  return useQuery({ queryKey: queryKeys.challengeAttempts, queryFn: api.challengeAttempts })
}

export function useLab() {
  return useQuery({ queryKey: queryKeys.lab, queryFn: api.lab, refetchInterval: 20_000 })
}

export function useStartSession(machineId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: StartSimulationInput) => api.startSession(machineId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.machines })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
    },
  })
}

export function useResetMachine(machineId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.resetMachine(machineId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.machines })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
    },
  })
}

export function useSendCommand(sessionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (command: string) => api.sendCommand(sessionId, command),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.machines })
      void queryClient.invalidateQueries({ queryKey: queryKeys.sessions })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
    },
  })
}

export function useCompleteLesson(lessonId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (timeSpentSeconds: number) => api.completeLesson(lessonId, timeSpentSeconds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.lesson(lessonId) })
      void queryClient.invalidateQueries({ queryKey: ['paths'] })
      void queryClient.invalidateQueries({ queryKey: ['courses'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      void queryClient.invalidateQueries({ queryKey: queryKeys.progress })
    },
  })
}

export function useSubmitAssessment(assessmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ attemptToken, answers }: { attemptToken: string; answers: AssessmentAnswer[] }) =>
      api.submitAssessment(assessmentId, attemptToken, answers),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['paths'] })
      void queryClient.invalidateQueries({ queryKey: ['courses'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      void queryClient.invalidateQueries({ queryKey: queryKeys.progress })
    },
  })
}

export function useSubmitChallenge() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (slug: string) => api.submitChallenge(slug),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.challenges })
      void queryClient.invalidateQueries({ queryKey: queryKeys.challengeMetrics })
      void queryClient.invalidateQueries({ queryKey: queryKeys.challengeAttempts })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      void queryClient.invalidateQueries({ queryKey: queryKeys.progress })
    },
  })
}
