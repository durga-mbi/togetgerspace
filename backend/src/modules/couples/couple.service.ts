import mongoose from 'mongoose';
import { Couple } from './couple.model';
import { Room } from '../rooms/room.model';
import { User } from '../users/user.model';
import { getRedis } from '../../database/redis';
import { AppError } from '../../utils/apiResponse';
import { CONSTANTS } from '../../config/constants';
import { generateRandomCode } from '../../utils/hash';
import { AcceptInviteInput } from './couple.schema';

export class CoupleService {
  /**
   * Generate a unique invite code and store in Redis with 24h TTL.
   * The code maps to the inviterId so we know who sent it when accepted.
   */
  async generateInvite(userId: string): Promise<{ code: string; expiresIn: number }> {
    // Check if user is already in an active couple
    const existing = await this.findCoupleByUserId(userId);
    if (existing) {
      throw new AppError('You are already in a relationship', 409, 'ALREADY_COUPLED');
    }

    const redis = getRedis();

    // Revoke any old invite code from this user
    const oldCodeKey = `invite_user:${userId}`;
    const oldCode = await redis.get(oldCodeKey);
    if (oldCode) {
      await redis.del(CONSTANTS.REDIS_KEYS.INVITE_CODE(oldCode));
    }

    // Generate unique code
    let code: string;
    let attempts = 0;
    do {
      code = generateRandomCode(CONSTANTS.INVITE_CODE_LENGTH);
      const exists = await redis.get(CONSTANTS.REDIS_KEYS.INVITE_CODE(code));
      if (!exists) break;
      attempts++;
    } while (attempts < 10);

    const ttl = CONSTANTS.TTL.INVITE_CODE;

    // Store: invite code → userId
    await redis.setex(CONSTANTS.REDIS_KEYS.INVITE_CODE(code!), ttl, userId);
    // Store: userId → invite code (for revocation)
    await redis.setex(oldCodeKey, ttl, code!);

    return { code: code!, expiresIn: ttl };
  }

  /**
   * Accept an invite code — validates, creates Couple + Room atomically.
   */
  async acceptInvite(
    input: AcceptInviteInput,
    acceptorId: string,
  ): Promise<{ couple: InstanceType<typeof Couple>; room: InstanceType<typeof Room> }> {
    const redis = getRedis();
    const codeKey = CONSTANTS.REDIS_KEYS.INVITE_CODE(input.code);

    const inviterId = await redis.get(codeKey);
    if (!inviterId) {
      throw new AppError('Invalid or expired invite code', 400, 'INVALID_CODE');
    }

    if (inviterId === acceptorId) {
      throw new AppError('You cannot use your own invite code', 400, 'SELF_INVITE');
    }

    // Check acceptor not already in a couple
    const acceptorCouple = await this.findCoupleByUserId(acceptorId);
    if (acceptorCouple) {
      throw new AppError('You are already in a relationship', 409, 'ALREADY_COUPLED');
    }

    // Check inviter not already in a couple (race condition guard)
    const inviterCouple = await this.findCoupleByUserId(inviterId);
    if (inviterCouple) {
      throw new AppError('This invite is no longer valid', 409, 'INVITER_COUPLED');
    }

    // Check both users exist
    const [inviter, acceptor] = await Promise.all([
      User.findById(inviterId),
      User.findById(acceptorId),
    ]);

    if (!inviter || !acceptor) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    // Create room first, then couple
    const room = await Room.create({ coupleId: new mongoose.Types.ObjectId() });

    const couple = await Couple.create({
      userOne: inviterId,
      userTwo: acceptorId,
      roomId: room._id,
      status: 'active',
    });

    // Update room with actual coupleId
    room.coupleId = couple._id;
    await room.save();

    // Cleanup Redis
    await redis.del(codeKey);
    await redis.del(`invite_user:${inviterId}`);

    return { couple, room };
  }

  async getCouple(userId: string): Promise<{
    couple: InstanceType<typeof Couple>;
    partner: InstanceType<typeof User>;
    roomId: string;
  }> {
    const couple = await this.findCoupleByUserId(userId);
    if (!couple) {
      throw new AppError('No relationship found', 404, 'NO_COUPLE');
    }

    const partnerId =
      couple.userOne.toString() === userId
        ? couple.userTwo.toString()
        : couple.userOne.toString();

    const partner = await User.findById(partnerId);
    if (!partner) {
      throw new AppError('Partner not found', 404, 'PARTNER_NOT_FOUND');
    }

    return {
      couple,
      partner,
      roomId: couple.roomId.toString(),
    };
  }

  async findCoupleByUserId(userId: string): Promise<InstanceType<typeof Couple> | null> {
    return Couple.findOne({
      $or: [{ userOne: userId }, { userTwo: userId }],
      status: 'active',
    });
  }
}

export const coupleService = new CoupleService();
