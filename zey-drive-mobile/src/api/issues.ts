import axios from "axios";
import { ENV } from "@/config";
import { apiClient } from "./client";
import type { ApiResponse } from "@/types/api";

/** Problem reports to the back office issue list (POST /api/v1/issues). Signing in is optional. */

export const ISSUE_CATEGORIES = [
  "INCORRECT_ANSWER",
  "UNCLEAR_QUESTION",
  "TRANSLATION_ERROR",
  "CONTENT_ERROR",
  "TECHNICAL_ERROR",
  "PAYMENT",
  "ACCOUNT",
  "SUGGESTION",
  "OTHER",
] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export interface IssueReport {
  category: IssueCategory;
  description: string;
  questionId?: number;
  contact?: string;
  page?: string;
  language?: string;
  appVersion?: string;
  platform?: string;
}

/**
 * Sends a report and returns its number. With a server session it carries the account; without one,
 * or when the session is no longer accepted, it goes without, so a sign-in problem can still be reported.
 */
export async function reportIssue(report: IssueReport, hasServerSession: boolean): Promise<number> {
  const body = { ...report, source: "APP" };
  if (hasServerSession) {
    try {
      const response = await apiClient.post<ApiResponse<{ id: number }>>("/v1/issues", body);
      return response.data.data!.id;
    } catch (error) {
      if ((error as { response?: { status?: number } })?.response?.status !== 401) throw error;
    }
  }
  const response = await axios.post<ApiResponse<{ id: number }>>(`${ENV.API_BASE_URL}/v1/issues`, body, { timeout: 15000 });
  return response.data.data!.id;
}
