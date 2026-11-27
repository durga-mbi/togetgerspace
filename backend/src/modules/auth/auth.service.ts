import { v4 as uuidv4 } from 'uuid';
import { User } from '../users/user.model';
import { hashPassword, comparePassword } from '../../utils/hash';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../utils/jwt';
import { getRedis } from '../../database/redis';
import { AppError } from '../../utils/apiResponse';
import { CONSTANTS } from '../../config/constants';
import { RegisterInput, LoginInput } from './auth.schema';
import { AuthTokens } from './auth.types';

export class AuthService {
  private getRefreshTokenTTL(): number {
    // 7 days in seconds
    return 7 * 24 * 60 * 60;
  }

  async register(input: RegisterInput): Promise<{ user: InstanceType<typeof User>; tokens: AuthTokens }> {
    // Check if email or username already taken
    const existing = await User.findOne({
      $or: [{ email: input.email }, { username: input.username }],
    });

    if (existing) {
      if (existing.email === input.email) {
        throw new AppError('An account with this email already exists', 409, 'EMAIL_TAKEN');
      }
      throw new AppError('This username is already taken', 409, 'USERNAME_TAKEN');
    }

    const passwordHash = await hashPassword(input.password);

    const user = await User.create({
      name: input.name,
      username: input.username,
      email: input.email,
      passwordHash,
    });

    const tokens = await this.generateTokenPair(user.id as string, user.email, user.username);

    return { user, tokens };
  }

  async login(input: LoginInput): Promise<{ user: InstanceType<typeof User>; tokens: AuthTokens }> {
    // Explicitly select passwordHash since it's excluded by default
    const user = await User.findOne({ email: input.email }).select('+passwordHash');

    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await comparePassword(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    // Update status to online
    user.status = 'online';
    await user.save();

    const tokens = await this.generateTokenPair(user.id as string, user.email, user.username);

    return { user, tokens };
  }

  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    // Check if token is blacklisted
    const redis = getRedis();
    const blacklisted = await redis.get(CONSTANTS.REDIS_KEYS.REFRESH_TOKEN_BLACKLIST(payload.tokenId));
    if (blacklisted) {
      throw new AppError('Refresh token has been revoked', 401, 'TOKEN_REVOKED');
    }

    // Blacklist old token (rotation)
    await redis.setex(
      CONSTANTS.REDIS_KEYS.REFRESH_TOKEN_BLACKLIST(payload.tokenId),
      this.getRefreshTokenTTL(),
      '1',
    );

    const user = await User.findById(payload.userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    return this.generateTokenPair(payload.userId, user.email, user.username);
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = verifyRefreshToken(refreshToken);
      const redis = getRedis();
      await redis.setex(
        CONSTANTS.REDIS_KEYS.REFRESH_TOKEN_BLACKLIST(payload.tokenId),
        this.getRefreshTokenTTL(),
        '1',
      );
    } catch {
      // If token is invalid, logout is still "successful" — don't throw
    }
  }

  async getMe(userId: string): Promise<InstanceType<typeof User>> {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    return user;
  }

  private async generateTokenPair(
    userId: string,
    email: string,
    username: string,
  ): Promise<AuthTokens> {
    const tokenId = uuidv4();

    const accessToken = generateAccessToken({ userId, email, username });
    const refreshToken = generateRefreshToken({ userId, tokenId });

    return { accessToken, refreshToken };
  }
}

export const authService = new AuthService();
