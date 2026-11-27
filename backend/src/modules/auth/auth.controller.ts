import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { sendSuccess } from '../../utils/apiResponse';
import { env } from '../../config/env';

const REFRESH_TOKEN_COOKIE = 'refreshToken';

const cookieOptions = {
  httpOnly: true,
  secure: !env.isDev,
  sameSite: 'lax' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
};

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, tokens } = await authService.register(req.body);

      res.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, cookieOptions);

      sendSuccess(
        res,
        { user, accessToken: tokens.accessToken },
        'Account created successfully',
        201,
      );
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, tokens } = await authService.login(req.body);

      res.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, cookieOptions);

      sendSuccess(res, { user, accessToken: tokens.accessToken }, 'Login successful');
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken = req.cookies[REFRESH_TOKEN_COOKIE] as string | undefined;

      if (!refreshToken) {
        res.status(401).json({ success: false, error: 'No refresh token', code: 'NO_REFRESH_TOKEN' });
        return;
      }

      const tokens = await authService.refreshTokens(refreshToken);

      res.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, cookieOptions);

      sendSuccess(res, { accessToken: tokens.accessToken }, 'Token refreshed');
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken = req.cookies[REFRESH_TOKEN_COOKIE] as string | undefined;

      if (refreshToken) {
        await authService.logout(refreshToken);
      }

      res.clearCookie(REFRESH_TOKEN_COOKIE);

      sendSuccess(res, null, 'Logged out successfully');
    } catch (error) {
      next(error);
    }
  }

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = (req as Request & { user: { userId: string } }).user;
      const user = await authService.getMe(userId);
      sendSuccess(res, { user });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
