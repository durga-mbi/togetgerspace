import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;

export const connectMongoDB = async (): Promise<void> => {
  let attempts = 0;

  while (attempts < MAX_RETRIES) {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
      });
      logger.info('✅ MongoDB connected successfully');
      return;
    } catch (error) {
      attempts++;
      logger.error(
        `❌ MongoDB connection failed (attempt ${attempts}/${MAX_RETRIES})`,
        { error },
      );

      if (attempts >= MAX_RETRIES) {
        logger.error('MongoDB connection failed after maximum retries. Exiting.');
        process.exit(1);
      }

      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
};

mongoose.connection.on('disconnected', () => {
  logger.warn('⚠️  MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  logger.info('✅ MongoDB reconnected');
});
