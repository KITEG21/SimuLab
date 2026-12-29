import { http } from './client'
import type {
  Alarm,
  Assessment,
  AssessmentAnswer,
  AssessmentResult,
  AuthResponse,
  ClassStudent,
  Challenge,
  ChallengeAttempt,
  ChallengeMetrics,
  ChallengeSubmitResult,
  CommandResponse,
  CourseDetail,
  Dashboard,
  Downtime,
  LabOverview,
  LearningPathDetail,
  LearningPathSummary,
  Lesson,
  LessonProgress,
  LessonTaskCheck,
  LoginInput,
  Machine,
  MachineEvent,
  Oee,
  OeeSnapshot,
  Progress,
  RegisterInput,
  ResetMachineResponse,
  Session,
  SessionDetail,
  StartSimulationInput,
  UserProfile,
} from './types'

export const api = {
  // Auth
  login: (input: LoginInput) => http.post<AuthResponse>('/api/auth/login', input),
  register: (input: RegisterInput) => http.post<AuthResponse>('/api/auth/register', input),
  me: () => http.get<UserProfile>('/api/auth/me'),
  startDemo: () => http.post<AuthResponse>('/api/auth/demo'),
  deleteAccount: () => http.delete<void>('/api/auth/me'),

  // Dashboard & progress
  dashboard: () => http.get<Dashboard>('/api/dashboard'),
  progress: () => http.get<Progress>('/api/progress'),

  // Academy
  paths: () => http.get<LearningPathSummary[]>('/api/learning/paths'),
  path: (slug: string) => http.get<LearningPathDetail>(`/api/learning/paths/${slug}`),
  course: (slug: string) => http.get<CourseDetail>(`/api/learning/courses/${slug}`),
  lesson: (id: string) => http.get<Lesson>(`/api/learning/lessons/${id}`),
  checkLessonTask: (lessonId: string, taskKey: string, answer: string | null) =>
    http.post<LessonTaskCheck>(`/api/learning/lessons/${lessonId}/tasks/${taskKey}/check`, { answer }),
  completeLesson: (id: string, timeSpentSeconds: number) =>
    http.post<LessonProgress>(`/api/learning/lessons/${id}/complete`, { timeSpentSeconds }),
  assessment: (id: string) => http.get<Assessment>(`/api/learning/assessments/${id}`),
  submitAssessment: (id: string, attemptToken: string, answers: AssessmentAnswer[]) =>
    http.post<AssessmentResult>(`/api/learning/assessments/${id}/submit`, { attemptToken, answers }),

  // Machines & simulations
  machines: () => http.get<Machine[]>('/api/machines'),
  machine: (id: string) => http.get<Machine>(`/api/machines/${id}`),
  machineOee: (id: string) => http.get<Oee>(`/api/machines/${id}/oee`),
  machineOeeHistory: (id: string) => http.get<OeeSnapshot[]>(`/api/machines/${id}/oee/history`),
  machineEvents: (id: string, take = 60) =>
    http.get<MachineEvent[]>(`/api/machines/${id}/events?take=${take}`),
  machineDowntimes: (id: string, take = 50) => http.get<Downtime[]>(`/api/machines/${id}/downtimes?take=${take}`),
  classifyDowntime: (machineId: string, downtimeId: string, reasonCode: string) =>
    http.post<Downtime>(`/api/machines/${machineId}/downtimes/${downtimeId}/classify`, { reasonCode }),
  machineAlarms: (id: string, take = 50) =>
    http.get<Alarm[]>(`/api/machines/${id}/alarms?take=${take}`),
  activeSession: (machineId: string) =>
    http.get<Session | undefined>(`/api/machines/${machineId}/active-session`),
  startSession: (machineId: string, input: StartSimulationInput) =>
    http.post<Session>(`/api/machines/${machineId}/sessions`, input),
  resetMachine: (machineId: string) =>
    http.post<ResetMachineResponse>(`/api/machines/${machineId}/reset`),

  sessions: () => http.get<Session[]>('/api/simulations'),
  session: (id: string) => http.get<SessionDetail>(`/api/simulations/${id}`),
  sessionEvents: (id: string) => http.get<MachineEvent[]>(`/api/simulations/${id}/events`),
  sendCommand: (sessionId: string, command: string) =>
    http.post<CommandResponse>(`/api/simulations/${sessionId}/commands`, { command }),

  // Challenges
  challenges: () => http.get<Challenge[]>('/api/challenges'),
  challengeMetrics: () => http.get<ChallengeMetrics>('/api/challenges/metrics'),
  challengeAttempts: () => http.get<ChallengeAttempt[]>('/api/challenges/attempts'),
  submitChallenge: (slug: string) =>
    http.post<ChallengeSubmitResult>(`/api/challenges/${slug}/submit`),

  // Instructor
  classStudents: () => http.get<ClassStudent[]>('/api/class/students'),
  classStudentProgress: (studentId: string) => http.get<Progress>(`/api/class/students/${studentId}/progress`),

  // Lab
  lab: () => http.get<LabOverview>('/api/lab/overview'),
}
