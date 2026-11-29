import { apiClient, apiErrorDetail, normalizeApiError } from './api'
import type { ApiError } from './api'
import type { ApiKeyCreateResponse, ApiKeyItem, ApiKeyList, CreateApiKeyPayload, UpdateApiKeyPayload } from '@/types'

const BASE = '/api/v1/api-keys'

/** Normalisasi error, tapi pertahankan pesan detail backend untuk 403. */
function toAdminError(error: unknown): ApiError {
  const normalized = normalizeApiError(error)
  if (normalized.status === 403) {
    const detail = apiErrorDetail(error)
    if (detail) return { ...normalized, message: detail }
  }
  return normalized
}

export async function listApiKeys(page = 1, pageSize = 20): Promise<ApiKeyList> {
  try {
    const response = await apiClient.get<ApiKeyList>(BASE, {
      params: { page, page_size: pageSize },
    })
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

export async function getApiKey(keyId: string): Promise<ApiKeyItem> {
  try {
    const response = await apiClient.get<ApiKeyItem>(`${BASE}/${encodeURIComponent(keyId)}`)
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

export async function createApiKey(payload: CreateApiKeyPayload): Promise<ApiKeyCreateResponse> {
  try {
    const response = await apiClient.post<ApiKeyCreateResponse>(BASE, payload)
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

export async function updateApiKey(keyId: string, payload: UpdateApiKeyPayload): Promise<ApiKeyItem> {
  try {
    const response = await apiClient.patch<ApiKeyItem>(`${BASE}/${encodeURIComponent(keyId)}`, payload)
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

/** Cabut key (soft revoke di backend: is_active=false, baris dipertahankan). */
export async function deleteApiKey(keyId: string): Promise<void> {
  try {
    await apiClient.delete(`${BASE}/${encodeURIComponent(keyId)}`)
  } catch (error) {
    throw toAdminError(error)
  }
}
