/**
 * AUTO-GENERATED API CLIENT
 * Resource: default
 */
import { APIRequestContext, APIResponse } from '@playwright/test';

export class DefaultClient {
  private defaultHeaders: Record<string, string>;

  constructor(private request: APIRequestContext, defaultHeaders: Record<string, string> = {}) {
    const envAuth: Record<string, string> = {
      ...(process.env.API_AUTH_TOKEN ? { Authorization: `Bearer ${process.env.API_AUTH_TOKEN}` } : {}),
      ...(process.env.API_KEY ? { [process.env.API_KEY_HEADER || 'X-API-Key']: process.env.API_KEY } : {}),
    };
    this.defaultHeaders = { ...envAuth, ...defaultHeaders };
  }

  /**
   * Health
   * [GET] /health
   */
  async healthHealthGet(queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/health`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Root
   * [GET] /
   */
  async rootGet(queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Dashboard
   * [GET] /dashboard
   */
  async dashboardDashboardGet(queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/dashboard`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }
}
