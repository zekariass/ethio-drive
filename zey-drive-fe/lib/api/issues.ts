import axios from 'axios';
import { apiClient } from './client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8085';

export const ISSUE_CATEGORIES = [
  'INCORRECT_ANSWER', 'UNCLEAR_QUESTION', 'TRANSLATION_ERROR', 'CONTENT_ERROR',
  'TECHNICAL_ERROR', 'PAYMENT', 'ACCOUNT', 'SUGGESTION', 'OTHER',
] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export interface IssueReport {
  category: IssueCategory;
  description: string;
  questionId?: number;
  contact?: string;
  page?: string;
  language?: string;
}

/** "Report a problem". Signed in, the report carries the account; signed out, it is sent without one. */
export async function reportIssue(report: IssueReport, signedIn: boolean): Promise<number> {
  const body = { ...report, source: 'WEB', platform: 'web' };
  const response = signedIn
    ? await apiClient.getClient().post('/api/v1/issues', body)
    : await axios.post(`${API_BASE_URL}/api/v1/issues`, body, { timeout: 30000 });
  return response.data.data.id as number;
}
