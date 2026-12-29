export interface AuthResponse {
  userId: string
  email: string
  displayName: string
  role: string
  token: string
  expiresAt: string
}

export interface UserProfile {
  userId: string
  email: string
  displayName: string
  role: string
}

export interface LearningPathSummary {
  id: string
  slug: string
  title: string
  description: string
  icon: string
  accent: string
  courseCount: number
  lessonCount: number
  completedLessons: number
  passedAssessments: number
  progressPercent: number
}

export interface CourseSummary {
  id: string
  slug: string
  title: string
  description: string
  level: string
  estimatedMinutes: number
  lessonCount: number
  completedLessons: number
  completed: boolean
  assessmentId: string | null
  assessmentPassed: boolean
  bestAssessmentScore: number | null
  progressPercent: number
}

export interface LearningPathDetail {
  id: string
  slug: string
  title: string
  description: string
  icon: string
  accent: string
  lessonCount: number
  completedLessons: number
  progressPercent: number
  courses: CourseSummary[]
  finalExam: PathExam | null
}

export interface PathExam {
  id: string
  title: string
  description: string
  questionBankSize: number
  questionsPerAttempt: number
  passingScore: number
  timeLimitMinutes: number
  locked: boolean
  pendingCourses: string[]
  passed: boolean
  bestScore: number | null
}

export interface CourseLesson {
  id: string
  slug: string
  title: string
  summary: string
  order: number
  estimatedMinutes: number
  status: string
}

export interface CourseDetail {
  course: CourseSummary
  lessons: CourseLesson[]
}

export interface Lesson {
  id: string
  slug: string
  title: string
  summary: string
  contentMarkdown: string
  order: number
  estimatedMinutes: number
  courseId: string
  courseTitle: string
  courseSlug: string
  pathId: string
  pathTitle: string
  pathSlug: string
  status: string
  completedAt: string | null
  assessmentId: string | null
  /** Keys of the lesson's tasks (exercises and G-code objectives), in order. */
  taskKeys: string[]
  /** Keys this learner has already solved, as recorded by the server. */
  solvedTasks: string[]
}

export interface LessonTaskCheck {
  taskKey: string
  correct: boolean
  attempts: number
  /** Worked solution: only sent when the answer is right or after two wrong attempts. */
  solution: string | null
  pendingTasks: number
  /** Why a G-code program was rejected (a warning left, missing or extra cut). */
  feedback: string | null
}

export interface LessonProgress {
  lessonId: string
  status: string
  completedAt: string | null
  timeSpentSeconds: number
}

export interface AssessmentQuestion {
  id: string
  order: number
  prompt: string
  options: string[]
}

export interface Assessment {
  id: string
  /** Null for the final exam of a path. */
  courseId: string | null
  courseSlug: string | null
  pathSlug: string
  pathTitle: string
  isFinalExam: boolean
  /** A final exam stays locked (no questions) until every course test of the path is passed. */
  locked: boolean
  pendingCourses: string[]
  title: string
  description: string
  passingScore: number
  timeLimitMinutes: number
  /** A random draw from the bank, options already shuffled by the server; a new one on every load. */
  questions: AssessmentQuestion[]
  /** Identifies this draw; the server regrades the same questions and option order from it. */
  attemptToken: string
  questionBankSize: number
  previousAttempts: number
  previouslyPassed: boolean
  revealAfterAttempts: number
}

export interface AssessmentAnswer {
  questionId: string
  selectedIndex: number
}

export interface QuestionResult {
  questionId: string
  prompt: string
  selectedIndex: number
  /** Null while solutions are hidden (not passed yet and fewer attempts than revealAfterAttempts). */
  correctIndex: number | null
  correct: boolean
  explanation: string | null
}

export interface AssessmentResult {
  attemptId: string
  score: number
  passed: boolean
  passingScore: number
  correctAnswers: number
  totalQuestions: number
  results: QuestionResult[]
  solutionsRevealed: boolean
  attemptNumber: number
  revealAfterAttempts: number
}

export interface Session {
  id: string
  machineId: string
  machineCode: string
  machineName: string
  status: string
  targetCount: number
  plannedMinutes: number
  faultProfile: string
  /** Cutting speed as % of the catalogue's nominal Vc (70–130). */
  cuttingSpeedPct: number
  /** Feed as % of the catalogue's nominal feed (70–130). */
  feedPct: number
  /** Simulated seconds per real second (1, 2, 5 or 10). */
  simulationSpeed: number
  toolChanges: number
  startedAt: string
  endedAt: string | null
  totalCount: number
  goodCount: number
  scrapCount: number
  plannedDowntimeSeconds: number
  unplannedDowntimeSeconds: number
  completionReason: string | null
  isActive: boolean
  progressPercent: number
}

export interface Oee {
  availabilityPct: number
  performancePct: number
  qualityPct: number
  oeePct: number
  totalCount: number
  goodCount: number
  scrapCount: number
  plannedProductionSeconds: number
  operatingSeconds: number
  plannedDowntimeSeconds: number
  unplannedDowntimeSeconds: number
  idealCycleTimeSeconds: number
}

export interface OeeSnapshot {
  id: string
  machineId: string
  sessionId: string | null
  periodStart: string
  periodEnd: string
  createdAt: string
  metrics: Oee
}

export interface Machine {
  id: string
  code: string
  name: string
  type: string
  description: string
  controller: string
  axisCount: number
  idealCycleTimeSeconds: number
  location: string
  state: string
  imageKey: string
  activeSession: Session | null
  liveOee: Oee | null
  activeAlarms: number
  lastEventAt: string | null
}

export interface MachineEvent {
  id: string
  eventId: string
  machineId: string
  sessionId: string | null
  type: string
  state: string | null
  occurredAt: string
  data: Record<string, unknown>
}

export interface Alarm {
  id: string
  machineId: string
  sessionId: string | null
  code: string
  severity: string
  message: string
  source: string | null
  raisedAt: string
  clearedAt: string | null
  acknowledged: boolean
  active: boolean
}

export interface ChallengeCriterion {
  metric: string
  comparison: string
  target: number
  label: string
}

export interface Challenge {
  id: string
  slug: string
  title: string
  description: string
  briefing: string
  difficulty: string
  xpReward: number
  criteria: ChallengeCriterion[]
  passed: boolean
  passedAt: string | null
  attempts: number
  bestScore: number
}

export interface ChallengeMetrics {
  sessionsCompleted: number
  totalCount: number
  goodCount: number
  scrapCount: number
  qualityPct: number
  availabilityPct: number
  performancePct: number
  oeePct: number
  bestOeePct: number
  unplannedDowntimeSeconds: number
  alarmCount: number
  distinctEventTypes: number
  hasBreakdown: boolean
  recoveredFromBreakdown: boolean
}

export interface ChallengeCriterionResult {
  metric: string
  label: string
  comparison: string
  target: number
  actual: number
  passed: boolean
}

export interface ChallengeSubmitResult {
  attemptId: string
  passed: boolean
  score: number
  completedAt: string
  metrics: ChallengeMetrics
  criteria: ChallengeCriterionResult[]
}

export interface ChallengeAttempt {
  id: string
  challengeId: string
  challengeSlug: string
  challengeTitle: string
  passed: boolean
  score: number
  completedAt: string
}

export interface Badge {
  code: string
  title: string
  description: string
  icon: string
  earned: boolean
}

export interface CourseCompletion {
  courseId: string
  slug: string
  title: string
  pathTitle: string
  lessonCount: number
  completedLessons: number
  completed: boolean
}

export interface AcademyProgress {
  totalLessons: number
  completedLessons: number
  totalCourses: number
  completedCourses: number
  assessmentsPassed: number
  assessmentAttempts: number
  learningSeconds: number
  courses: CourseCompletion[]
}

export interface AssessmentAttempt {
  id: string
  assessmentId: string
  assessmentTitle: string
  score: number
  passed: boolean
  completedAt: string
}

export interface Progress {
  userId: string
  displayName: string
  email: string
  academy: AcademyProgress
  simulationsTotal: number
  simulationsCompleted: number
  bestOeePct: number
  averageOeePct: number
  bestQualityPct: number
  challengesPassed: number
  challengesTotal: number
  challengeAttempts: number
  xp: number
  badges: Badge[]
  recentSessions: Session[]
  recentAssessmentAttempts: AssessmentAttempt[]
  challenges: Challenge[]
}

export interface ClassStudent {
  id: string
  displayName: string
  email: string
  createdAt: string
  lastActivityAt: string | null
  lessonsCompleted: number
  totalLessons: number
  assessmentsPassed: number
  sessionsCompleted: number
  challengesPassed: number
  totalChallenges: number
  bestFinalOeePct: number
}

export interface ContinueLearning {
  lessonId: string
  lessonTitle: string
  courseTitle: string
  courseSlug: string
  pathTitle: string
  pathSlug: string
}

export interface Dashboard {
  userId: string
  displayName: string
  academy: AcademyProgress
  continue: ContinueLearning | null
  activeSession: Session | null
  recentSessions: Session[]
  bestOeePct: number
  simulationsCompleted: number
  challengesPassed: number
  challengesTotal: number
  nextChallenge: Challenge | null
  xp: number
}

export interface CommandResponse {
  session: Session
  oee: Oee | null
  message: string
}

export interface SessionDetail {
  session: Session
  oee: Oee
}

export interface ResetMachineResponse {
  sessionId: string | null
  machineState: string
  status: string
}

export interface LabBrokerInfo {
  transport: string
  topicPrefix: string
  eventsTopicPattern: string
  commandsTopicPattern: string
  simulatorAvailable: boolean
}

export interface LabOverview {
  machines: Machine[]
  recentEvents: MachineEvent[]
  metrics: ChallengeMetrics
  broker: LabBrokerInfo
}

export interface StartSimulationInput {
  targetCount: number
  plannedMinutes: number
  faultProfile: string
  cuttingSpeedPct: number
  feedPct: number
  simulationSpeed: number
}

export interface RegisterInput {
  email: string
  displayName: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface Downtime {
  id: string
  machineId: string
  sessionId: string
  /** Technical message reported by the machine, e.g. "Sobrecarga del husillo". */
  systemReason: string
  category: 'Planned' | 'Unplanned' | string
  startedAt: string
  endedAt: string | null
  durationSeconds: number
  isOpen: boolean
  /** Business category chosen by the operator; null until classified. */
  reasonCode: string | null
  reasonLabel: string | null
  suggestedCode: string | null
  classifiedAt: string | null
  canClassify: boolean
}
