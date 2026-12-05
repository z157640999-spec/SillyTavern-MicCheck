// Public symmetric coach entry points; the legacy opponent module remains import-compatible.
export { computeSmartFallbackMove, computeSmartPostLossSubstitution, computeSmartSideChoice, fetchOnlineModels, listEligibleBenchSubs, requestAICoachMove, requestAICoachPostLossDecision, requestAICoachSideChoice, requestFinalSwapForSide } from './opponent_ai_client.js';
