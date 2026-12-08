export type PriorityKey = 'performance' | 'bugs' | 'story' | 'difficulty' | 'price';

export interface GameCabinetConfig {
  id: 'elden-ring' | 'hades' | 'stardew-valley' | 'baldurs-gate-3' | 'cyberpunk-2077';
  appId: number;
  name: string;
  genre: string;
  releaseYear: number;
  storeUrl: string;
  accentHex: string;
  position: {
    x: number;
    y: number;
    side: 'left' | 'right' | 'center';
  };
}

export interface SteamReviewItem {
  recommendationId: string;
  authorPlaytimeHours: number;
  votedUp: boolean;
  votesUp: number;
  steamPurchase: boolean;
  timestampCreated: number;
  weightedVoteScore: number;
  text: string;
}

export interface ScoreCalculationResult {
  sampleTotal: number;
  samplePositive: number;
  sampleNegative: number;
  sampleScorePct: number;
  steamTotal: number;
  steamPositive: number;
  steamNegative: number;
  steamAllTimePct: number;
  steamReviewScore: number;
  steamScoreDesc: string;
}

export interface TimeDiscoveryEstimate {
  sampleWordCount: number;
  avgWordsPerReview: number;
  estimatedManualMinutes: number;
  agentDurationMs: number;
  timeSavedMinutes: number;
  basisFormula: string;
}

export interface QACheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface AgentToolTraceStep {
  toolName: 'fetch_steam_reviews' | 'calculate_review_scores' | 'gemini_review_synthesizer';
  status: 'ok' | 'fallback' | 'error';
  durationMs: number;
  summary: string;
}

export interface GeminiVerdictSummary {
  verdictLabel: 'Strong Fit' | 'Conditional Fit' | 'Weak Fit';
  fitScore: number;
  fitExplanation: string;
  likes: [string, string, string];
  dislikes: [string, string, string];
  priorityEvidence: string;
  ratingsAlignmentSummary: string;
}

export interface InspectionResult {
  requestId: string;
  game: GameCabinetConfig;
  priority: PriorityKey;
  dataSource: 'STEAM_LIVE' | 'DEMO_FALLBACK';
  demoReason?: string;
  sourceApiUrl: string;
  steamDocsUrl: string;
  retrievedAtIso: string;
  scores: ScoreCalculationResult;
  timeEstimate: TimeDiscoveryEstimate;
  reviews: SteamReviewItem[];
  verdict: GeminiVerdictSummary | null;
  geminiError?: string;
  qaChecks: QACheckItem[];
  toolTrace: AgentToolTraceStep[];
}

export interface SavedVerdictRecord {
  id: string;
  gameId: GameCabinetConfig['id'];
  appId: number;
  gameName: string;
  priority: PriorityKey;
  dataSource: 'STEAM_LIVE' | 'DEMO_FALLBACK';
  sampleScorePct: number;
  steamAllTimePct: number;
  sampleTotal: number;
  verdictLabel: string;
  fitScore: number;
  fitExplanation: string;
  likes: string[];
  dislikes: string[];
  retrievedAtIso: string;
  savedAtIso: string;
  storeUrl: string;
}

export interface PlayerProfile {
  displayName: string;
  email: string;
  avatarDataUrl: string | null;
  xp: number;
  inspectedGameIds: string[];
}

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}
