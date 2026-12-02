/**
 * AUTO-GENERATED API CLIENT
 * Resource: backtesting
 */
import { APIRequestContext, APIResponse } from '@playwright/test';

export class BacktestingClient {
  private defaultHeaders: Record<string, string>;

  constructor(private request: APIRequestContext, defaultHeaders: Record<string, string> = {}) {
    const envAuth: Record<string, string> = {
      ...(process.env.API_AUTH_TOKEN ? { Authorization: `Bearer ${process.env.API_AUTH_TOKEN}` } : {}),
      ...(process.env.API_KEY ? { [process.env.API_KEY_HEADER || 'X-API-Key']: process.env.API_KEY } : {}),
    };
    this.defaultHeaders = { ...envAuth, ...defaultHeaders };
  }

  /**
   * Run Buy And Hold
   * [POST] /api/v1/backtest/buy-and-hold
   */
  async runBuyAndHold(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/backtest/buy-and-hold`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Run Dca
   * [POST] /api/v1/backtest/dca
   */
  async runDca(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/backtest/dca`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Run All Weather
   * [POST] /api/v1/backtest/all-weather
   */
  async runAllWeather(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/backtest/all-weather`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Run Momentum
   * [POST] /api/v1/backtest/momentum
   */
  async runMomentum(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/backtest/momentum`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Optimize Portfolio
   * [POST] /api/v1/backtest/optimize
   */
  async optimizePortfolio(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/backtest/optimize`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }

  /**
   * Compare All Strategies
   * [POST] /api/v1/backtest/compare
   */
  async compareAllStrategies(data: Record<string, any> | any = {}, extraHeaders?: Record<string, string>): Promise<APIResponse> {
    return this.request.post(`/api/v1/backtest/compare`, {
      data,
      headers: { ...this.defaultHeaders, ...extraHeaders },
    });
  }
}
