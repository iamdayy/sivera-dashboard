import type { UserRole } from '@/stores/auth'

// Tipe API yang sinkron dengan schema backend (api/schemas/*.py).
// ID selalu UUID string. Field nullable sesuai Optional di Pydantic.

export interface Camera {
  id: string
  name: string
  rtsp_url: null
  rtsp_configured: boolean
  stream_enabled: boolean
  latitude: number | null
  longitude: number | null
  resolution_w: number
  resolution_h: number
  fps: number
  roi_polygon: number[][] | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface CameraDetail extends Camera {
  active_calibration_id: string | null
  active_calibration_version: number | null
  active_calibration_rms: number | null
}

export interface PaginatedList<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export type CameraList = PaginatedList<Camera>

export interface CreateCameraPayload {
  name: string
  resolution_w: number
  resolution_h: number
  fps: number
  rtsp_url?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type UpdateCameraPayload = Partial<CreateCameraPayload>

export interface Calibration {
  id: string
  camera_id: string
  version: number
  k_matrix: number[][]
  k_original: number[][] | null
  k_undist: number[][] | null
  resolution_w: number | null
  resolution_h: number | null
  alpha: number | null
  per_view_errors: number[] | null
  dist_coeffs: number[]
  rms_reproj: number | null
  coverage_w: number | null
  coverage_h: number | null
  chessboard_cols: number | null
  chessboard_rows: number | null
  square_m: number | null
  calib_images: string[] | null
  notes: string | null
  is_active: boolean
  created_at: string
}

export interface CalibrationList {
  items: Calibration[]
  total: number
}

export interface GroundReference {
  id: string
  camera_id: string
  calibration_id: string
  version: number
  image_points: number[][]
  world_points: number[][]
  world_units: 'meter' | 'metre'
  description: string | null
  is_active: boolean
  created_at: string
  source_id: string | null
}

export interface GroundModel {
  id: string
  camera_id: string
  calibration_id: string
  ground_ref_id: string
  R_matrix: number[][]
  t_vector: number[]
  H_i2w: number[][]
  H_w2i: number[][]
  cam_height: number | null
  pitch_down_deg: number | null
  reproj_err_px: number | null
  bev_ppm: number
  bev_margin_m: number
  created_at: string
}

export interface GroundReferenceList {
  items: GroundReference[]
  total: number
}

export type PredictionJobStatus = 'pending' | 'processing' | 'done' | 'failed'
export type PredictionSourceType = 'upload' | 'rtsp_frame' | 'latest_rtsp'

export interface PredictionJob {
  id: string
  camera_id: string
  calibration_id: string
  ground_model_id: string
  depth_scale_id: string
  status: string
  source_type: string
  source_path: string | null
  source_ts: string | null
  max_frame_age_sec: number
  volume_cell_m: number
  volume_min_pts_per_cell: number
  seg_model: string | null
  seg_conf: number
  seg_classes: string[] | null
  return_outputs: string[] | null
  result: Record<string, unknown> | null
  error_msg: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
}

export interface SubmitPredictionResult {
  job_id: string
  status: string
  message: string
  estimated_duration_sec: number
}

export interface PredictionOutput {
  id: string
  job_id: string
  output_type: string
  file_path: string
  mime_type: string | null
  width: number | null
  height: number | null
  meta: Record<string, unknown> | null
  created_at: string
}

export interface DetectedInstance {
  id: string
  job_id: string
  cls_name: string
  confidence: number
  polygon_px: number[][]
  polygon_world: number[][] | null
  volume_m3: number | null
  footprint_m2: number | null
  height_mean_m: number | null
  height_max_m: number | null
  n_pixels: number
  created_at: string
}

export interface VolumeEstimate {
  id: string
  job_id: string
  method: string
  volume_m3: number
  volume_liter: number
  footprint_m2: number
  cell_m: number | null
  height_mean_m: number | null
  height_median_m: number | null
  n_cells: number | null
  n_points: number | null
  created_at: string
}

export interface HealthStatus {
  status: string
  version: string
  database: string
}

export type PredictionPrerequisiteCode =
  | 'prediction_requires_calibration'
  | 'prediction_requires_ground_reference'
  | 'prediction_requires_ground_model'
  | 'prediction_requires_depth_scale'
  | 'calibration_context_mismatch'
  | 'ground_reference_context_mismatch'
  | 'ground_reference_calibration_mismatch'
  | 'ground_model_context_mismatch'
  | 'ground_model_calibration_mismatch'
  | 'ground_model_reference_mismatch'
  | 'depth_scale_context_mismatch'
  | 'depth_scale_identity_missing'
  | 'depth_scale_model_mismatch'
  | 'depth_scale_invalid_saved_fit'
  | 'calibration_intrinsics_missing'
  | 'calibration_invalid_intrinsics'

export interface PredictionPrerequisites {
  camera_id: string
  source_type: PredictionSourceType
  ready: boolean
  has_active_calibration: boolean
  has_active_ground_model: boolean
  has_active_depth_scale: boolean
  calibration_intrinsics_missing: boolean
  legacy_upload: boolean
  missing: PredictionPrerequisiteCode[]
  active_calibration_id: string | null
  active_ground_model_id: string | null
  active_depth_scale_id: string | null
  active_ground_ref_id: string | null
  active_depth_model: string | null
}

export interface SubmitPredictionPayload {
  source_type: 'upload' | 'rtsp_frame' | 'latest_rtsp'
  seg_conf?: number
  seg_model?: string
  seg_classes?: string[]
  volume_cell_m?: number
  volume_min_pts_per_cell?: number
  max_frame_age_sec?: number
  return_outputs?: string[]
  file?: File
  timestamp?: string
}

export interface StreamResponse {
  camera_id: string
  enabled: boolean
  status: string
  checked_at: string
}

export type CaptureStatus = 'queued' | 'running' | 'stopping' | 'completed' | 'stopped' | 'expired' | 'failed'
export type CaptureComputeStatus = 'none' | 'queued' | 'running' | 'done' | 'failed'

export interface CaptureCreate {
  chessboard_cols: number
  chessboard_rows: number
  square_m: number
  interval_sec: number
  target_images: number
  max_duration_sec: number
  auto_calibrate: boolean
}

export interface CaptureResponse extends CaptureCreate {
  session_id: string
  camera_id: string
  status: CaptureStatus
  selection_version: number
  accepted: number
  rejected: number
  rejection_counts: Record<string, number>
  compute_status: CaptureComputeStatus
  compute_error_code: string | null
  compute_requested_at: string | null
  compute_started_at: string | null
  compute_completed_at: string | null
  result_calibration_id: string | null
  attempted: number
  captured: number
  failed_attempts: number
  resolution_w: number | null
  resolution_h: number | null
  error_code: string | null
  finish_reason: string | null
  created_at: string
  deadline_at: string
  started_at: string | null
  completed_at: string | null
  heartbeat_at: string | null
  last_capture_at: string | null
}

export interface CaptureImageResponse {
  id: string
  sequence: number
  width: number
  height: number
  size_bytes: number
  captured_at: string
  download_url: string
  quality_status: string
  rejection_reason: string | null
  sharpness: number | null
  corners: number[][] | null
  preview_url: string | null
}

export interface CaptureImageList {
  items: CaptureImageResponse[]
  total: number
}

export interface SnapshotResponse {
  id: string
  camera_id: string
  width: number
  height: number
  size_bytes: number
  captured_at: string
  image_url: string
}

export interface DepthModelIdentity {
  sha256: string
  ultralytics_version: string
  torch_version: string
  opencv_version: string
  preprocessing_version: string
  depth_convention: 'camera_axis_z'
  imgsz: number
}

export interface DepthScale {
  id: string
  camera_id: string
  ground_model_id: string
  depth_model: string
  model_identity?: DepthModelIdentity | null
  scale_s: number
  offset_b: number
  residuals: number[] | null
  mean_residual_m: number | null
  max_residual_m: number | null
  clip_min_m: number
  clip_max_m: number
  is_active: boolean
  created_at: string
}

export interface DepthScaleList {
  items: DepthScale[]
  total: number
}

export interface DepthMeasurement {
  x: number
  y: number
  distance_m: number
}

export interface DepthScaleCreate {
  // Two-step flow: depth_image_id from /preview endpoint
  depth_image_id?: string
  // Legacy flow: test_image source key
  test_image?: string
  depth_model?: string
  clip_min_m?: number
  clip_max_m?: number
  known_distances: DepthMeasurement[]
}

export interface DepthScaleImageResponse {
  image_id: string
  test_image: string
  image_url: string
  width: number
  height: number
  coordinate_system: 'undistorted_pixels'
  distance_type: 'camera_axis_z_m'
}

export interface DepthScalePreviewCreate {
  test_image?: string
  depth_model?: string
}

export interface DepthScalePreviewResponse {
  depth_image_id: string
  depth_visualization_url: string
  width: number
  height: number
  depth_stats: {
    min: number
    max: number
    mean: number
  }
  model_used: string
  imgsz: number
}

export type DepthScaleListResponse = DepthScaleList

export interface AutoPredictConfig {
  enabled: boolean
  interval_sec: number
  source_type: 'upload' | 'rtsp_frame' | 'latest_rtsp'
  seg_model: string
  seg_conf: number
  seg_classes: string[] | null
  volume_cell_m: number
  volume_min_pts_per_cell: number
  return_outputs: string[]
  max_frame_age_sec: number
}

export interface AutoPredictConfigUpdate {
  enabled?: boolean
  interval_sec?: number
  source_type?: 'upload' | 'rtsp_frame' | 'latest_rtsp'
  seg_model?: string
  seg_conf?: number
  seg_classes?: string[] | null
  volume_cell_m?: number
  volume_min_pts_per_cell?: number
  return_outputs?: string[] | null
  max_frame_age_sec?: number
}

export interface AutoPredictionLivePayload {
  run_id: string
  camera_id: string
  started_at: string | null
  captured_at: string | null
  completed_at: string | null
  frame_w: number
  frame_h: number
  frame_jpeg_base64: string | null
  segmentation: {
    has_mask: boolean
    waste_fraction_pct: number | null
    mask_png_base64: string | null
    overlay_png_base64: string | null
    coordinate_space: string
  }
  volume_liters: number | null
  volume_method: string | null
  saved: boolean
  job_id: string | null
  skip_reason: string | null
  error_code: string | null
}

export interface LatestPrediction {
  job_id: string
  camera_id: string
  completed_at: string | null
  volume_liters: number | null
  outputs: Record<string, string>
  seg_classes: string[] | null
}

// ---- Administrasi pengguna & API key (UC3/UC4, Fase 2 backend, Fase 4 dashboard) ----
// Sinkron dengan api/schemas/auth.py (UserResponse), api/schemas/users.py,
// dan api/schemas/api_keys.py di backend. ID selalu UUID string.

export interface AdminUser {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  created_at: string
  last_login_at: string | null
}

export type UserList = PaginatedList<AdminUser>

export interface CreateUserPayload {
  email: string
  full_name: string
  password: string
  role: UserRole
}

export interface UpdateUserPayload {
  full_name?: string
  role?: UserRole
  is_active?: boolean
}

export interface ResetPasswordPayload {
  new_password: string
}

/** Scope yang boleh dibawa sebuah API key: semua scope peran + ground_ref:write. */
export const KNOWN_SCOPES: readonly string[] = [
  'camera:read',
  'camera:write',
  'calibration:read',
  'calibration:write',
  'ground_ref:read',
  'ground_ref:write',
  'predict:read',
  'predict:write',
  'users:read',
  'users:write',
  'api_keys:read',
  'api_keys:write',
]

export interface ApiKeyItem {
  id: string
  name: string
  scopes: string[]
  camera_id: string | null
  is_active: boolean
  expires_at: string | null
  last_used_at: string | null
  created_at: string
  created_by_user_id: string | null
}

export type ApiKeyList = PaginatedList<ApiKeyItem>

/** Hanya dikembalikan sekali, saat pembuatan. Tidak pernah muncul di list/detail. */
export interface ApiKeyCreateResponse extends ApiKeyItem {
  api_key: string
}

export interface CreateApiKeyPayload {
  name: string
  scopes: string[]
  camera_id?: string | null
  expires_at?: string | null
}

export interface UpdateApiKeyPayload {
  name?: string
  scopes?: string[]
  camera_id?: string | null
  is_active?: boolean
  expires_at?: string | null
}
