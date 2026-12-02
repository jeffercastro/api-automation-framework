/**
 * AUTO-GENERATED API CLIENT
 * Resource: monte-carlo-simulation
 */
import { APIRequestContext, APIResponse } from '@playwright/test';

export class MonteCarloSimulationClient {
  private defaultHeaders: Record<string, string>;

  constructor(private request: APIRequestContext, defaultHeaders: Record<string, string> = {}) {
    const envAuth: Record<string, string> = {
      ...(process.env.API_AUTH_TOKEN ? { Authorization: `Bearer ${process.env.API_AUTH_TOKEN}` } : {}),
      ...(process.env.API_KEY ? { [process.env.API_KEY_HEADER || 'X-API-Key']: process.env.API_KEY } : {}),
    };
    this.defaultHeaders = { ...envAuth, ...defaultHeaders };
  }

  /**
   * Run Monte Carlo
   * [POST] /api/v1/simulation/monte-carlo
   */
  async runMonteCarlo(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/simulation/monte-carlo`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Run Sensitivity
   * [POST] /api/v1/simulation/sensitivity
   */
  async runSensitivity(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/simulation/sensitivity`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Probability Analysis
   * [POST] /api/v1/simulation/probability
   */
  async probabilityAnalysis(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/simulation/probability`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }
}
