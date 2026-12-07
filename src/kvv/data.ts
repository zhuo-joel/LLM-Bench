// KVV 内置数据集：取自 MoonshotAI/Kimi-Vendor-Verifier 的 testdata。
//   KVV_WALLE_CASES        ← testdata/walle_validator_cases/validator_cases/*/valid.jsonl（221 条）
//   KVV_GO_CASES           ← testdata/walle_validator_cases/go_validator_cases.jsonl（59 条）
//   KVV_PROMPT_TOKEN_CASES ← testdata/prompt_token_cases/{cases,vision_cases}.jsonl（72 条）
//   KVV_REJECT_CASES       ← testdata/toolcall_reject_cases/rejected_case.jsonl（3 条，精简复现）

import raw from './data/kvv-cases.json';

export interface KvvRejectCase {
  id: string;
  description: string;
  messages: any[];
  tools: any[];
  thinking?: { type: string } | null;
  origin: { msgCount: number; toolCount: number; promptTokens?: number };
}

export const KVV_WALLE_CASES = raw.walle as { suite: string; line: number; schema: unknown }[];
export const KVV_GO_CASES = raw.go as {
  id: string;
  accepted: boolean;
  schema: any;
  canonical?: any;
}[];
export const KVV_PROMPT_TOKEN_CASES = raw.promptTokens as {
  id: string;
  description: string;
  request: Record<string, any>;
  expected: number;
  vision: boolean;
}[];
export const KVV_REJECT_CASES = raw.reject as KvvRejectCase[];

/** 官方公布的基线分数，用于报告里的对照 */
export const KVV_OFFICIAL_BASELINES = {
  /** K3.1 Pro，thinking effort = max */
  k31pro: {
    model: 'kimi-k3.1-pro',
    effort: 'max',
    providers: [
      { name: 'Moonshot', ocrbench: 0.872, mmmu: 0.841, beam: 0.3917, deepswe: 0.755, toolcall: 0.972 },
      { name: 'AWS Bedrock', ocrbench: 0.881, mmmu: 0.838, beam: 0.3893, deepswe: 0.758, toolcall: 0.973 },
      { name: 'Baseten', ocrbench: 0.881, mmmu: 0.847, beam: 0.3897, deepswe: 0.746, toolcall: 0.98 },
      { name: 'Databricks', ocrbench: 0.882, mmmu: 0.842, beam: 0.3972, deepswe: 0.75, toolcall: 1.0 },
      { name: 'DigitalOcean', ocrbench: 0.88, mmmu: 0.846, beam: 0.3934, deepswe: null, toolcall: 0.98 },
      { name: 'Fireworks', ocrbench: 0.866, mmmu: 0.837, beam: 0.3888, deepswe: 0.754, toolcall: 0.986 },
      { name: 'Inferact (vLLM ref.)', ocrbench: 0.884, mmmu: 0.84, beam: 0.3913, deepswe: 0.758, toolcall: 0.972 },
      { name: 'Microsoft Foundry', ocrbench: 0.877, mmmu: 0.843, beam: 0.3835, deepswe: 0.755, toolcall: 1.0 },
      { name: 'Modal', ocrbench: 0.876, mmmu: 0.841, beam: 0.3883, deepswe: 0.764, toolcall: 1.0 },
      { name: 'Nebius', ocrbench: 0.869, mmmu: 0.842, beam: 0.3921, deepswe: 0.742, toolcall: 0.973 },
      { name: 'Together', ocrbench: 0.886, mmmu: 0.842, beam: 0.3842, deepswe: 0.735, toolcall: 0.998 },
      { name: 'Verda', ocrbench: 0.878, mmmu: 0.846, beam: 0.3976, deepswe: 0.757, toolcall: 1.0 },
    ],
  },
  /** K3，thinking effort = max */
  k3: {
    model: 'kimi-k3',
    effort: 'max',
    providers: [
      { name: 'Moonshot', ocrbench: 0.89, mmmu: 0.82, beam: 0.31, deepswe: 0.675 },
      { name: 'Fireworks', ocrbench: 0.89, mmmu: 0.82, beam: 0.3037, deepswe: 0.664 },
      { name: 'Baseten', ocrbench: 0.889, mmmu: 0.804, beam: 0.3219, deepswe: 0.693 },
      { name: 'Together', ocrbench: 0.897, mmmu: 0.82, beam: 0.316, deepswe: 0.678 },
      { name: 'DigitalOcean', ocrbench: 0.89, mmmu: 0.816, beam: null, deepswe: null },
      { name: 'Inferact (vLLM ref.)', ocrbench: 0.891, mmmu: 0.818, beam: 0.3188, deepswe: 0.695 },
      { name: 'Nebius', ocrbench: 0.878, mmmu: 0.814, beam: 0.2913, deepswe: 0.673 },
      { name: 'Modal', ocrbench: 0.887, mmmu: 0.817, beam: 0.322, deepswe: 0.658 },
      { name: 'RadixArk (SGLang ref.)', ocrbench: 0.895, mmmu: 0.82, beam: 0.3107, deepswe: 0.667 },
    ],
  },
} as const;

export const KVV_REPO_URL = 'https://github.com/MoonshotAI/Kimi-Vendor-Verifier';
export const KVV_BLOG_URL = 'https://kimi.ai/blog/kimi-vendor-verifier';
