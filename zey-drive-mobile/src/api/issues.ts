import axios, { type AxiosRequestConfig } from "axios";
import { ENV } from "@/config";
import { apiClient } from "./client";
import type { ApiResponse } from "@/types/api";

/** Problem reports to the back office issue list (POST /api/v1/issues). Signing in is optional. */

const UPLOAD_TIMEOUT = 120000;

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
export async function reportIssue(report: IssueReport, hasServerSession: boolean, pictures: string[] = []): Promise<number> {
  let body: object | FormData = { ...report, source: "APP" };
  // with pictures the report goes as a form: the fields by name, then the files
  let upload: AxiosRequestConfig | undefined;
  if (pictures.length) {
    const form = new FormData();
    Object.entries(body).forEach(([key, value]) => {
      if (value !== undefined) form.append(key, String(value));
    });
    pictures.forEach((uri, i) => {
      // React Native's way of adding a file on the phone
      form.append("images", { uri, name: `picture-${i + 1}.jpg`, type: "image/jpeg" } as unknown as Blob);
    });
    body = form;
    upload = { headers: { "Content-Type": "multipart/form-data" }, transformRequest: (data) => data, timeout: UPLOAD_TIMEOUT };
  }
  if (hasServerSession) {
    try {
      const response = await apiClient.post<ApiResponse<{ id: number }>>("/v1/issues", body, ...(upload ? [upload] : []));
      return response.data.data!.id;
    } catch (error) {
      if ((error as { response?: { status?: number } })?.response?.status !== 401) throw error;
    }
  }
  const response = await axios.post<ApiResponse<{ id: number }>>(`${ENV.API_BASE_URL}/v1/issues`, body, upload ?? { timeout: 15000 });
  return response.data.data!.id;
}
