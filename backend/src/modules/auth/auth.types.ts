import { IUser } from '../users/user.model';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: Omit<IUser, 'passwordHash'>;
  accessToken: string;
}

export interface AuthenticatedRequest extends Express.Request {
  user: {
    userId: string;
    email: string;
    username: string;
  };
}
