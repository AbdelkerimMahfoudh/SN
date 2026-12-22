import type { CorrectionService } from './types';
import { mockCorrectionService } from './mockCorrectionService';
import { createHttpCorrectionService } from './httpCorrectionService';

/**
 * Single switch point.
 * EXPO_PUBLIC_SN_API_URL set   → the SN backend (its own hosting; it holds the provider keys).
 * EXPO_PUBLIC_SN_API_URL empty → local mock corrections (clearly labelled MAQUETTE).
 * Only public values may go in EXPO_PUBLIC_*: never an AI provider key.
 */
const apiUrl = process.env.EXPO_PUBLIC_SN_API_URL?.replace(/\/+$/, '');

export const correctionService: CorrectionService = apiUrl
  ? createHttpCorrectionService(apiUrl, process.env.EXPO_PUBLIC_SN_APP_KEY ?? '')
  : mockCorrectionService;

export const correctionMode: 'api' | 'maquette' = apiUrl ? 'api' : 'maquette';
export type { CorrectionService, CorrectionRequest, CorrectionResult } from './types';
