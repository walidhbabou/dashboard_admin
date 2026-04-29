export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp?: Date;
}

export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

export class ErrorResponse {
  constructor(
    public statusCode: number,
    public message: string,
    public error?: string,
    public timestamp?: Date
  ) {}
}
