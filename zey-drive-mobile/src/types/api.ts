/** Generic API response wrapper used by all backend endpoints */
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  message?: string;
  error?: ApiError | null;
}

export interface ApiError {
  code: string;
  message: string;
}

/** Paginated response wrapper */
export interface PageResponse<T> {
  content: T[];
  page: PageInfo;
}

export interface PageInfo {
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
