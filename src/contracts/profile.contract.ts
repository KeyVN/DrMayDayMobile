export type SlideGender = 'male' | 'female' | 'other';

export type BackendGender = 'Nam' | 'Nữ' | 'Khác' | string;

/**
 * Profile DTO matching SLIDE 2 specification.
 */
export interface SlideProfileDto {
  id?: string;
  full_name: string;
  gender: SlideGender;
  year_of_birth: number;
  career?: string | null;
  ethnic?: string | null;
  hamlet_address?: string | null;
  commune_address?: string | null;
  city_address?: string | null;
  work_place?: string | null;
  health_insurance_number?: string | null;
  health_insurance_validate?: string | null;
  next_of_kin_name?: string | null;
  next_of_kin_phone?: string | null;
  first_visit?: boolean | string | null;
}

/**
 * Profile DTO matching current DrMayDayBackend (`GET/PUT /api/v1/profile`).
 */
export interface BackendProfileDto {
  id?: string | number;
  full_name: string;
  gender?: BackendGender | null;
  year_of_birth?: number | null;
  address?: string | null;
  ethnic?: string | null;
  occupation?: string | null;
  bhyt_code?: string | null;
}

export interface BranchSummary {
  branchId: number;
  branchName: string;
  address?: string | null;
  phoneNumber?: string | null;
  isActive: boolean;
}

export interface EmployeeProfile {
  personId: string;
  branchId: number | null;
  branchName?: string | null;
}

export interface PersonProfileResponse {
  person_id?: number | string;
  full_name?: string;
  date_of_birth?: number | string | null;
  gender?: string | null;
  phone_number?: string | null;
  province_city?: string | null;
  ward_commune?: string | null;
  street_address?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  avatar_url?: string | null;
}

export interface PatientProfileResponse {
  person_id?: number | string;
  occupation?: string | null;
  ethnicity?: string | null;
  health_insurance_number?: string | null;
  health_insurance_valid_until?: string | null;
  emergency_contact_name_and_address?: string | null;
  emergency_contact_phone_number?: string | null;
}

export interface AvatarResponse {
  avatar_url: string;
}

export interface AvatarUploadFile {
  uri: string;
  name?: string;
  type?: string;
}

/**
 * Unified domain model for Patient (and Doctor person/employee) profile.
 */
export interface PatientProfile {
  id: string;
  fullName: string;
  gender: SlideGender;
  yearOfBirth: number | null;
  dateOfBirth?: string | null;
  career: string | null;
  ethnic: string | null;
  hamletAddress: string | null;
  communeAddress: string | null;
  cityAddress: string | null;
  fullAddress: string | null;
  workPlace: string | null;
  healthInsuranceNumber: string | null;
  healthInsuranceValidate: string | null;
  nextOfKinName: string | null;
  nextOfKinPhone: string | null;
  firstVisit: boolean;
  avatarUrl?: string | null;
  branchId?: number | null;
  branchName?: string | null;
}

export type UpdateProfilePayload = Partial<Omit<PatientProfile, 'id'>>;

export interface UserNotificationSettings {
  appointmentReminderEnabled: boolean;
  labResultEnabled: boolean;
  soundEnabled: boolean;
}
