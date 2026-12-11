import { apiClient } from "./client";
import type { FlaggedQuestionResponse } from "@/types/flagged-questions";

interface FlaggedQuestionsPageResponse {
  content: FlaggedQuestionResponse[];
  page?: {
    number?: number;
    size?: number;
    totalElements?: number;
    totalPages?: number;
  };
}

/**
 * Fetch paginated flagged questions.
 * GET /api/v1/flags?page={page}&size={size}
 */
export async function fetchFlaggedQuestionsList(
  page: number,
  size: number,
): Promise<FlaggedQuestionsPageResponse> {
  const url = "/v1/flags";

  const response = await apiClient.get<{ data: FlaggedQuestionsPageResponse }>(
    url,
    { params: { page, size } },
  );

  const payload = response.data?.data ?? response.data;
  return {
    content: Array.isArray((payload as FlaggedQuestionsPageResponse).content)
      ? (payload as FlaggedQuestionsPageResponse).content
      : [],
    page: (payload as FlaggedQuestionsPageResponse).page,
  };
}

/**
 * Remove flag from a question.
 * DELETE /api/v1/flags/{questionId}
 */
export async function removeFlagFromQuestion(
  questionId: number,
): Promise<void> {
  const url = `/v1/flags/${questionId}`;

  await apiClient.delete(url);
}
