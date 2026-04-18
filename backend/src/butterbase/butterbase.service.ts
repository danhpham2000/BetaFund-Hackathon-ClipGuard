import {
  BadGatewayException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { runtimeConfig } from '../config/env';

type QueryOptions = {
  select?: string;
  limit?: number;
  offset?: number;
  order?: string;
  filters?: Record<string, string>;
};

type UploadRequest = {
  filename: string;
  contentType: string;
  sizeBytes: number;
  public?: boolean;
};

@Injectable()
export class ButterbaseService {
  private readonly dataBaseUrl = `${runtimeConfig.butterbaseApiUrl}/v1/${runtimeConfig.butterbaseAppId}`;
  private readonly storageBaseUrl = `${runtimeConfig.butterbaseApiUrl}/storage/${runtimeConfig.butterbaseAppId}`;

  async listRows<T>(table: string, options: QueryOptions = {}): Promise<T[]> {
    const url = new URL(`${this.dataBaseUrl}/${table}`);

    if (options.select) {
      url.searchParams.set('select', options.select);
    }
    if (typeof options.limit === 'number') {
      url.searchParams.set('limit', String(options.limit));
    }
    if (typeof options.offset === 'number') {
      url.searchParams.set('offset', String(options.offset));
    }
    if (options.order) {
      url.searchParams.set('order', options.order);
    }

    for (const [field, value] of Object.entries(options.filters ?? {})) {
      url.searchParams.set(field, value);
    }

    return this.request<T[]>(url.toString(), { method: 'GET' });
  }

  async getRowById<T>(table: string, id: string): Promise<T> {
    try {
      return await this.request<T>(`${this.dataBaseUrl}/${table}/${id}`, { method: 'GET' });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException(`${table} record ${id} was not found`);
      }
      throw error;
    }
  }

  async insertRow<T>(table: string, data: Record<string, unknown>): Promise<T> {
    return this.request<T>(`${this.dataBaseUrl}/${table}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateRow<T>(table: string, id: string, data: Record<string, unknown>): Promise<T> {
    return this.request<T>(`${this.dataBaseUrl}/${table}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async createUploadUrl(payload: UploadRequest) {
    return this.request<{
      uploadUrl: string;
      objectKey: string;
      objectId: string;
      expiresIn: number;
    }>(`${this.storageBaseUrl}/upload`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async createDownloadUrl(objectId: string) {
    return this.request<{
      downloadUrl: string;
      filename: string;
      expiresIn: number;
    }>(`${this.storageBaseUrl}/download/${objectId}`, {
      method: 'GET',
    });
  }

  async logWorkflowEvent(event: {
    entity_type: string;
    entity_id: string;
    stage: string;
    status: string;
    detail?: Record<string, unknown>;
  }) {
    await this.insertRow('workflow_events', {
      ...event,
      detail: event.detail ?? {},
    });
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    let response: Response;

    try {
      response = await fetch(url, {
        ...init,
        headers: {
          Authorization: `Bearer ${runtimeConfig.butterbaseServiceKey}`,
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
      });
    } catch (error) {
      throw new ServiceUnavailableException('Butterbase request failed to reach the API', {
        cause: error,
      });
    }

    const rawBody = await response.text();
    const parsedBody = rawBody ? this.safeJsonParse(rawBody) : null;

    if (!response.ok) {
      const message = this.extractErrorMessage(parsedBody, rawBody, response.status);

      if (response.status === 404) {
        throw new NotFoundException(message);
      }
      if (response.status === 409 || message.toLowerCase().includes('unique')) {
        throw new ConflictException(message);
      }
      throw new BadGatewayException(message);
    }

    return parsedBody as T;
  }

  private safeJsonParse(value: string): unknown {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  private extractErrorMessage(parsedBody: unknown, rawBody: string, status: number): string {
    if (typeof parsedBody === 'string' && parsedBody.trim()) {
      return parsedBody;
    }

    if (parsedBody && typeof parsedBody === 'object') {
      const candidate =
        (parsedBody as Record<string, unknown>).message ??
        (parsedBody as Record<string, unknown>).error ??
        (parsedBody as Record<string, unknown>).details;

      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate;
      }
    }

    if (rawBody.trim()) {
      return rawBody;
    }

    return `Butterbase request failed with HTTP ${status}`;
  }
}
