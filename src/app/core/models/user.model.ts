export interface User {
  id?: number;
  username: string;
  email: string;
  fullName?: string;
  phone?: string;
  enabled?: boolean;
  roles?: Role[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Role {
  id?: number;
  name: string;
}

export interface UserProfileResponse {
  id: number;
  username: string;
  email: string;
  fullName?: string;
  phone?: string;
  enabled: boolean;
  roles: Role[];
}

export interface UpdateProfileRequest {
  email?: string;
  fullName?: string;
  phone?: string;
}

export interface UpdatePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
  fullName?: string;
  phone?: string;
  role?: string;
}
