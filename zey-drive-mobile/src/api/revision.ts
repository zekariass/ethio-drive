import { apiClient } from "./client";
import type { ApiResponse } from "@/types";
import type {
  RevisionSessionGetRequest,
  RevisionSessionGetResponse,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
  RevisionSessionQuestionsResponse,
  Explanation,
  Tip,
} from "@/types/revision";

/**
 * Initialize or resume a revision session.
 * POST /api/v1/revision/sessions/get
 */
export async function initRevisionSession(
  request: RevisionSessionGetRequest,
): Promise<RevisionSessionGetResponse> {
  const url = "/v1/revision/sessions/get";

  const response = await apiClient.post<
    ApiResponse<RevisionSessionGetResponse>
  >(url, request);

  if (!response.data.data) {
    throw new Error("Empty revision session response");
  }

  return response.data.data;
}

/**
 * Submit an answer for a question in a revision session.
 * POST /api/v1/revision/sessions/{sessionId}/submit
 */
export async function submitRevisionAnswer(
  sessionId: string,
  request: SubmitAnswerRequest,
): Promise<SubmitAnswerResponse> {
  const url = `/v1/revision/sessions/${sessionId}/submit`;

  const response = await apiClient.post<ApiResponse<SubmitAnswerResponse>>(
    url,
    request,
  );

  if (!response.data.data) {
    throw new Error("Empty submit answer response");
  }

  return response.data.data;
}

/**
 * Complete a revision session.
 * PATCH /api/v1/revision/sessions/{sessionId}/complete
 */
export async function completeRevisionSession(
  sessionId: string,
): Promise<void> {
  const url = `/v1/revision/sessions/${sessionId}/complete`;

  await apiClient.patch(url);
}

/**
 * Fetch paginated questions for a session.
 * GET /api/v1/revision/sessions/{sessionId}/questions
 */
export async function fetchSessionQuestions(
  sessionId: string,
  page: number,
  size: number = 10,
): Promise<RevisionSessionQuestionsResponse> {
  const url = `/v1/revision/sessions/${sessionId}/questions`;

  const response = await apiClient.get<
    ApiResponse<RevisionSessionQuestionsResponse>
  >(url, {
    params: { page, size, sort: "id,asc" },
  });

  if (!response.data.data) {
    throw new Error("Empty session questions response");
  }

  return response.data.data;
}

/**
 * Fetch explanation for a question.
 * GET /api/v1/questions/{questionId}/explanation
 */
export async function fetchQuestionExplanation(
  questionId: number,
): Promise<Explanation | null> {
  const url = `/v1/questions/${questionId}/explanation`;

  try {
    const response = await apiClient.get<ApiResponse<Explanation>>(url);
    return response.data.data ?? null;
  } catch {
    return null;
  }
}

/**
 * Fetch tips for a question.
 * GET /api/v1/questions/{questionId}/tips
 */
export async function fetchQuestionTips(
  questionId: number,
): Promise<Tip[]> {
  const url = `/v1/questions/${questionId}/tips`;

  try {
    const response = await apiClient.get<ApiResponse<Tip[]>>(url);
    const tips = response.data.data ?? [];
    return tips
      .filter((t) => t.active !== false)
      .sort((a, b) => (a.order ?? a.displayOrder ?? 0) - (b.order ?? b.displayOrder ?? 0));
  } catch {
    return [];
  }
}

/**
 * Flag a question.
 * POST /api/v1/flags/{questionId}
 */
export async function flagQuestion(questionId: number): Promise<boolean> {
  try {
    await apiClient.post(`/v1/flags/${questionId}`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Unflag a question.
 * DELETE /api/v1/flags/{questionId}
 */
export async function unflagQuestion(questionId: number): Promise<boolean> {
  try {
    await apiClient.delete(`/v1/flags/${questionId}`);
    return true;
  } catch {
    return false;
  }
}
