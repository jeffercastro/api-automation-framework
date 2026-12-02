/**
 * AUTO-GENERATED API CLIENT
 * Resource: assets
 */
import { APIRequestContext, APIResponse } from '@playwright/test';

export class AssetsClient {
  private defaultHeaders: Record<string, string>;

  constructor(private request: APIRequestContext, defaultHeaders: Record<string, string> = {}) {
    const envAuth: Record<string, string> = {
      ...(process.env.API_AUTH_TOKEN ? { Authorization: `Bearer ${process.env.API_AUTH_TOKEN}` } : {}),
      ...(process.env.API_KEY ? { [process.env.API_KEY_HEADER || 'X-API-Key']: process.env.API_KEY } : {}),
    };
    this.defaultHeaders = { ...envAuth, ...defaultHeaders };
  }

  /**
   * List Assets
   * [GET] /api/v1/assets/
   */
  async listAssets(queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/api/v1/assets/`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Asset Summary
   * [GET] /api/v1/assets/summary
   */
  async assetSummary(queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/api/v1/assets/summary`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Get Prices
   * [GET] /api/v1/assets/{ticker}/prices
   */
  async getPrices(ticker: string | number, queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/api/v1/assets/${ticker}/prices`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Get Returns
   * [GET] /api/v1/assets/{ticker}/returns
   */
  async getReturns(ticker: string | number, queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/api/v1/assets/${ticker}/returns`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Ingest Assets
   * [POST] /api/v1/assets/ingest
   */
  async ingestAssets(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/assets/ingest`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Get Macro
   * [GET] /api/v1/assets/macro/{series_name}
   */
  async getMacro(series_name: string | number, queryParams?: Record<string, any>, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(`/api/v1/assets/macro/${series_name}`, {
      params: queryParams,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }
}
