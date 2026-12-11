import { apiClient } from "./client";
import type {
  MockTestConfigResponse,
  GetMockTestQuestionsResponse,
  SubmitMockTestAnswersRequest,
  SubmitMockTestAnswersResponse,
  MockTestListResponse,
} from "@/types/mock-test";

/**
 * Fetch the current user profile (used to get jurisdictionId).
 * GET /v1/users/me
 */
export async function fetchCurrentUser(): Promise<{
  activeJurisdictionId?: number;
  activeJurisdiction?: { id: number };
}> {
  const response = await apiClient.get("/v1/users/me");
  return response.data?.data ?? response.data;
}

/**
 * Fetch mock test config for a jurisdiction + licence category.
 * GET /v1/mock-test-config/jurisdiction/{jId}/licence-category/{lcId}
 */
export async function fetchMockTestConfig(
  jurisdictionId: number,
  licenceCategoryId: number,
): Promise<MockTestConfigResponse> {
  const response = await apiClient.get(
    `/v1/mock-test-config/jurisdiction/${jurisdictionId}/licence-category/${licenceCategoryId}`,
  );
  return response.data?.data ?? response.data;
}

/**
 * Start a mock test and fetch questions.
 * POST /v1/mock-tests/questions
 */
export async function fetchMockTestQuestions(
  jurisdictionId: number,
  licenceCategoryId: number,
): Promise<GetMockTestQuestionsResponse> {
  const response = await apiClient.post("/v1/mock-tests/questions", {
    jurisdictionId,
    licenceCategoryId,
  });
  return response.data?.data ?? response.data;
}

/**
 * Submit mock test answers.
 * POST /v1/mock-tests/submit
 *
 * The backend may wrap the response as { data: { ... } } or return flat.
 * We normalise to ensure the result always has a usable `id` field.
 */
export async function submitMockTestAnswers(
  payload: SubmitMockTestAnswersRequest,
): Promise<SubmitMockTestAnswersResponse> {
  const response = await apiClient.post("/v1/mock-tests/submit", payload);
  const raw = response.data?.data ?? response.data;
  // Normalise: backend may use `mockTestId` instead of `id`
  if (raw && !raw.id && raw.mockTestId) {
    raw.id = raw.mockTestId;
  }
  return raw;
}

/**
 * Fetch mock test results by test ID.
 * GET /v1/mock-tests/{testId}/results
 */
export async function fetchMockTestResults(
  testId: number,
): Promise<SubmitMockTestAnswersResponse> {
  const response = await apiClient.get(`/v1/mock-tests/${testId}/results`);
  return response.data?.data ?? response.data;
}

/**
 * Fetch paginated list of completed mock tests.
 * GET /v1/mock-tests?status=completed&page={p}&size=10&sort=completedAt,desc
 */
export async function fetchMockTestHistory(
  page: number,
  size = 10,
): Promise<MockTestListResponse> {
  const response = await apiClient.get("/v1/mock-tests", {
    params: {
      status: "completed",
      page,
      size,
      sort: "completedAt,desc",
    },
  });
  const data = response.data?.data ?? response.data;

  if (data?.content && Array.isArray(data.content)) {
    return {
      content: data.content,
      page: data.page ?? { number: page, size, totalElements: 0, totalPages: 1 },
    };
  }
  if (Array.isArray(data)) {
    return {
      content: data,
      page: { number: 0, size, totalElements: data.length, totalPages: 1 },
    };
  }
  return { content: [], page: { number: 0, size, totalElements: 0, totalPages: 0 } };
}
