/**
 * Development AI assistant endpoint (`POST /dev/assistant/ask`).
 *
 * These types mirror backend/app/assistant/router.py. Update them together.
 *
 * Answers use fictional demo memories only. The Groq key stays on the server: never put it here.
 */

import { ApiError, apiRequest } from './client';

/** Same limit as the backend. */
export const MAX_QUESTION_LENGTH = 500;
/** Longer than the backend's own 20-second limit for the AI service. */
export const ASK_TIMEOUT_MS = 30_000;

export type AssistantSource = {
  id: string;
  title: string;
  /** ISO 8601 with UTC offset. */
  created_at: string;
  /** Exact text from the memory. */
  excerpt: string;
};

export type AssistantAnswer = {
  status: 'answered' | 'insufficient_evidence';
  answer: string;
  /** Empty when there is not enough evidence. */
  sources: AssistantSource[];
};

/** POST /dev/assistant/ask */
export async function askAssistant(question: string, timeoutMs = ASK_TIMEOUT_MS): Promise<AssistantAnswer> {
  try {
    const res = await apiRequest<AssistantAnswer & { notice: string }>('/dev/assistant/ask', {
      method: 'POST',
      body: { question: question.trim() },
      timeoutMs,
    });
    return { status: res.status, answer: res.answer, sources: res.sources };
  } catch (error) {
    // The shared POST timeout message is about saving entries. Nothing is saved here.
    if (error instanceof ApiError && error.kind === 'timeout') {
      throw new ApiError('timeout', 'The assistant is taking too long to answer. Please try again.');
    }
    throw error;
  }
}
