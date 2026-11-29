import { apiClient, apiErrorDetail, normalizeApiError } from './api'
import type { ApiError } from './api'
import type { AdminUser, CreateUserPayload, ResetPasswordPayload, UpdateUserPayload, UserList } from '@/types'

const BASE = '/api/v1/users'

/** Normalisasi error, tapi pertahankan pesan detail backend untuk 403
 * (guard Admin-terakhir: "Admin cannot deactivate their own account"). */
function toAdminError(error: unknown): ApiError {
  const normalized = normalizeApiError(error)
  if (normalized.status === 403) {
    const detail = apiErrorDetail(error)
    if (detail) return { ...normalized, message: detail }
  }
  return normalized
}

export async function listUsers(page = 1, pageSize = 20): Promise<UserList> {
  try {
    const response = await apiClient.get<UserList>(BASE, {
      params: { page, page_size: pageSize },
    })
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

export async function getUser(userId: string): Promise<AdminUser> {
  try {
    const response = await apiClient.get<AdminUser>(`${BASE}/${encodeURIComponent(userId)}`)
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

export async function createUser(payload: CreateUserPayload): Promise<AdminUser> {
  try {
    const response = await apiClient.post<AdminUser>(BASE, payload)
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

export async function updateUser(userId: string, payload: UpdateUserPayload): Promise<AdminUser> {
  try {
    const response = await apiClient.patch<AdminUser>(`${BASE}/${encodeURIComponent(userId)}`, payload)
    return response.data
  } catch (error) {
    throw toAdminError(error)
  }
}

export async function resetUserPassword(userId: string, payload: ResetPasswordPayload): Promise<void> {
  try {
    await apiClient.post(`${BASE}/${encodeURIComponent(userId)}/reset-password`, payload)
  } catch (error) {
    throw toAdminError(error)
  }
}
