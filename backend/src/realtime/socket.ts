import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { socketAuthMiddleware, AuthenticatedSocket } from './socket.middleware';
import { presenceService } from './presence.service';
import { Couple } from '../modules/couples/couple.model';
import { Room } from '../modules/rooms/room.model';
import { Message, MessageType } from '../modules/messages/message.model';

export const getIO = (): Server | null => (SocketServer as any).instance?.io ?? null;

export class SocketServer {
  private static instance: SocketServer;
  public io: Server;

  private constructor(httpServer: HttpServer) {
    this.io = new Server(httpServer, {
      cors: {
        origin: (origin, callback) => {
          if (!origin || origin.startsWith('http://localhost:') || origin === env.FRONTEND_URL) {
            callback(null, true);
          } else {
            callback(null, true);
          }
        },
        credentials: true,
        methods: ['GET', 'POST'],
      },
      pingTimeout: 20000,
      pingInterval: 25000,
    });

    this.setupMiddlewares();
    this.setupEventHandlers();
  }

  public static init(httpServer: HttpServer): SocketServer {
    if (!SocketServer.instance) {
      SocketServer.instance = new SocketServer(httpServer);
    }
    return SocketServer.instance;
  }

  public static getInstance(): SocketServer {
    if (!SocketServer.instance) {
      throw new Error('SocketServer has not been initialized yet');
    }
    return SocketServer.instance;
  }

  private setupMiddlewares(): void {
    this.io.use(socketAuthMiddleware);
  }

  private setupEventHandlers(): void {
    this.io.on('connection', async (rawSocket: Socket) => {
      const socket = rawSocket as AuthenticatedSocket;
      const user = socket.data.user;

      if (!user) {
        socket.disconnect();
        return;
      }

      logger.info(`🔌 Socket connected: ${user.username} (${user.userId}) [id: ${socket.id}]`);

      // Set user online in Redis
      await presenceService.setUserOnline(user.userId, socket.id);

      // Look up user's active couple to find partner
      let partnerId: string | null = null;

      try {
        const coupleDoc = await Couple.findOne({
          $or: [{ userOne: user.userId }, { userTwo: user.userId }],
          status: 'active',
        });

        if (coupleDoc) {
          partnerId =
            coupleDoc.userOne.toString() === user.userId
              ? coupleDoc.userTwo.toString()
              : coupleDoc.userOne.toString();
          socket.data.coupleId = coupleDoc._id.toString();

          // Auto-join couple room on connect
          const coupleRoomId = coupleDoc.roomId.toString();
          socket.join(`room:${coupleRoomId}`);
          socket.data.roomId = coupleRoomId;

          // Broadcast to partner's direct room that this user is online
          this.io.to(`user:${partnerId}`).emit('partner:presence', {
            userId: user.userId,
            status: 'online',
            currentRoomId: coupleRoomId,
            lastActive: new Date().toISOString(),
          });

          // Also check if partner is already online/in_room and send to this user
          if (partnerId) {
            const partnerPresence = await presenceService.getUserPresence(partnerId);
            if (partnerPresence && partnerPresence.status !== 'offline') {
              socket.emit('partner:presence', {
                userId: partnerId,
                status: partnerPresence.status,
                currentRoomId: partnerPresence.currentRoomId,
                lastActive: partnerPresence.lastActive,
              });
            }
          }
        }
      } catch (err: any) {
        logger.warn('Failed finding couple in socket connection', { error: err.message });
      }

      // Join user's personal room for direct messages/nudges
      socket.join(`user:${user.userId}`);

      // ─── 1. Room Join & Leave ──────────────────────────────────────
      socket.on('room:join', async (data: { roomId: string }, callback?: (res: any) => void) => {
        try {
          const { roomId } = data;
          if (!roomId) {
            callback?.({ success: false, error: 'No roomId provided' });
            return;
          }

          socket.join(`room:${roomId}`);
          socket.data.roomId = roomId;

          // Update presence to 'in_room' in Redis
          await presenceService.setUserOnline(user.userId, socket.id, roomId);

          // Notify room members
          socket.to(`room:${roomId}`).emit('room:user_joined', {
            userId: user.userId,
            username: user.username,
            timestamp: new Date().toISOString(),
          });

          // Direct event to this socket for guaranteed state flip
          socket.emit('room:joined_success', {
            roomId,
            userId: user.userId,
            status: 'in_room',
          });

          // Send current activeMedia if one is already saved in the room
          try {
            const roomDoc = await Room.findById(roomId).lean();
            if (roomDoc?.activeMedia?.mediaId) {
              socket.emit('watch:init_state', {
                provider: roomDoc.activeMedia.provider,
                videoId: roomDoc.activeMedia.mediaId,
                title: roomDoc.activeMedia.title || 'YouTube Video',
                status: roomDoc.activeMedia.status || 'playing',
                position: roomDoc.activeMedia.position || 0,
              });
            }
          } catch (e: any) {
            logger.warn('Failed to load room active media on join', { error: e.message });
          }

          // Notify partner specifically
          if (partnerId) {
            this.io.to(`user:${partnerId}`).emit('partner:presence', {
              userId: user.userId,
              status: 'in_room',
              currentRoomId: roomId,
              lastActive: new Date().toISOString(),
            });

            const partnerPresence = await presenceService.getUserPresence(partnerId);
            if (partnerPresence && partnerPresence.status === 'in_room' && partnerPresence.currentRoomId === roomId) {
              socket.emit('partner:presence', {
                userId: partnerId,
                status: 'in_room',
                currentRoomId: roomId,
                lastActive: partnerPresence.lastActive,
              });
            }
          }

          logger.info(`User ${user.username} successfully joined room ${roomId}`);
          callback?.({ success: true, roomId });
        } catch (err: any) {
          logger.error('Error in room:join', { error: err.message });
          callback?.({ success: false, error: 'Failed to join room' });
        }
      });

      socket.on('room:leave', async (data: { roomId: string }) => {
        const { roomId } = data;
        socket.leave(`room:${roomId}`);
        socket.data.roomId = undefined;

        await presenceService.setUserOnline(user.userId, socket.id);

        socket.to(`room:${roomId}`).emit('room:user_left', {
          userId: user.userId,
          username: user.username,
          timestamp: new Date().toISOString(),
        });

        if (partnerId) {
          this.io.to(`user:${partnerId}`).emit('partner:presence', {
            userId: user.userId,
            status: 'online',
            lastActive: new Date().toISOString(),
          });
        }
      });

      // ─── 2. Real-Time Chat & Love Notes ────────────────────────────
      socket.on(
        'chat:send_message',
        async (
          data: {
            roomId: string;
            content: string;
            type?: MessageType;
            metadata?: { color?: string; mediaUrl?: string; duration?: number; title?: string };
          },
          callback?: (res: any) => void,
        ) => {
          try {
            const { roomId, content, type = 'text', metadata } = data;

            if (!content || !content.trim()) {
              callback?.({ success: false, error: 'Message content cannot be empty' });
              return;
            }

            if (!socket.data.coupleId) {
              const couple = await Couple.findOne({
                $or: [{ userOne: user.userId }, { userTwo: user.userId }],
                status: 'active',
              });
              if (couple) {
                socket.data.coupleId = couple._id.toString();
              }
            }

            if (!socket.data.coupleId) {
              callback?.({ success: false, error: 'Couple relationship required' });
              return;
            }

            const newMessage = await Message.create({
              roomId: new mongoose.Types.ObjectId(roomId),
              coupleId: new mongoose.Types.ObjectId(socket.data.coupleId),
              senderId: new mongoose.Types.ObjectId(user.userId),
              content: content.trim(),
              type,
              metadata,
              readBy: [new mongoose.Types.ObjectId(user.userId)],
            });

            const populatedMessage = await Message.findById(newMessage._id)
              .populate('senderId', 'name username avatar')
              .lean();

            // Broadcast new message to the room AND partner direct user channel
            this.io.to(`room:${roomId}`).emit('chat:new_message', populatedMessage);
            if (partnerId) {
              this.io.to(`user:${partnerId}`).emit('chat:new_message', populatedMessage);
            }

            callback?.({ success: true, message: populatedMessage });
          } catch (err: any) {
            logger.error('Error in chat:send_message', { error: err.message });
            callback?.({ success: false, error: 'Failed to send message' });
          }
        },
      );

      socket.on('chat:typing_start', (data: { roomId: string }) => {
        socket.to(`room:${data.roomId}`).emit('chat:partner_typing', {
          isTyping: true,
          userId: user.userId,
          username: user.username,
        });
        if (partnerId) {
          this.io.to(`user:${partnerId}`).emit('chat:partner_typing', {
            isTyping: true,
            userId: user.userId,
            username: user.username,
          });
        }
      });

      socket.on('chat:typing_stop', (data: { roomId: string }) => {
        socket.to(`room:${data.roomId}`).emit('chat:partner_typing', {
          isTyping: false,
          userId: user.userId,
          username: user.username,
        });
        if (partnerId) {
          this.io.to(`user:${partnerId}`).emit('chat:partner_typing', {
            isTyping: false,
            userId: user.userId,
            username: user.username,
          });
        }
      });

      socket.on(
        'chat:add_reaction',
        async (data: { messageId: string; emoji: string; roomId: string }) => {
          try {
            const { messageId, emoji, roomId } = data;
            const msg = await Message.findById(messageId);
            if (!msg) return;

            const existingIdx = msg.reactions.findIndex(
              (r) => r.userId.toString() === user.userId && r.emoji === emoji,
            );

            if (existingIdx > -1) {
              msg.reactions.splice(existingIdx, 1);
            } else {
              msg.reactions.push({
                userId: new mongoose.Types.ObjectId(user.userId),
                emoji,
              });
            }

            await msg.save();

            this.io.to(`room:${roomId}`).emit('chat:reaction_updated', {
              messageId,
              reactions: msg.reactions,
            });
            if (partnerId) {
              this.io.to(`user:${partnerId}`).emit('chat:reaction_updated', {
                messageId,
                reactions: msg.reactions,
              });
            }
          } catch (err: any) {
            logger.error('Error in chat:add_reaction', { error: err.message });
          }
        },
      );

      // ─── 3. Synchronized Watch Party (YouTube) ─────────────────────
      socket.on(
        'watch:change_media',
        async (data: { roomId: string; videoId: string; title?: string }) => {
          try {
            const { roomId, videoId, title } = data;
            const videoTitle = title || 'YouTube Video';
            if (mongoose.Types.ObjectId.isValid(roomId)) {
              await Room.findByIdAndUpdate(roomId, {
                activeMedia: {
                  provider: 'youtube',
                  mediaId: videoId,
                  title: videoTitle,
                  status: 'playing',
                  position: 0,
                  updatedBy: new mongoose.Types.ObjectId(user.userId),
                  updatedAt: new Date(),
                },
              });
            }

            const payload = {
              videoId,
              title: videoTitle,
              changedBy: user.username,
              position: 0,
              status: 'playing' as const,
            };

            this.io.to(`room:${roomId}`).emit('watch:media_changed', payload);
            if (partnerId) {
              this.io.to(`user:${partnerId}`).emit('watch:media_changed', payload);
            }
          } catch (err: any) {
            logger.error('Error in watch:change_media', { error: err.message });
          }
        },
      );

      socket.on(
        'watch:sync_state',
        async (data: {
          roomId: string;
          status: 'playing' | 'paused';
          position: number;
        }) => {
          try {
            if (mongoose.Types.ObjectId.isValid(data.roomId)) {
              await Room.findByIdAndUpdate(data.roomId, {
                'activeMedia.status': data.status,
                'activeMedia.position': data.position || 0,
                'activeMedia.updatedAt': new Date(),
              });
            }

            const payload = {
              status: data.status,
              position: data.position || 0,
              byUsername: user.username,
              timestamp: Date.now(),
            };

            socket.to(`room:${data.roomId}`).emit('watch:state_synced', payload);
            if (partnerId) {
              this.io.to(`user:${partnerId}`).emit('watch:state_synced', payload);
            }
          } catch (err: any) {
            logger.error('Error in watch:sync_state', { error: err.message });
          }
        },
      );

      socket.on('watch:get_state', async (data: { roomId: string }, callback?: (res: any) => void) => {
        try {
          if (!mongoose.Types.ObjectId.isValid(data.roomId)) return;
          const roomDoc = await Room.findById(data.roomId).lean();
          if (roomDoc?.activeMedia?.mediaId) {
            const payload = {
              provider: roomDoc.activeMedia.provider,
              videoId: roomDoc.activeMedia.mediaId,
              title: roomDoc.activeMedia.title || 'YouTube Video',
              status: roomDoc.activeMedia.status || 'playing',
              position: roomDoc.activeMedia.position || 0,
            };
            socket.emit('watch:init_state', payload);
            callback?.({ success: true, data: payload });
          }
        } catch (err: any) {
          logger.error('Error in watch:get_state', { error: err.message });
        }
      });

      // ─── 3b. Local Video Live Streaming (WebRTC Signaling) ────────
      socket.on(
        'local_video:start',
        (data: { roomId: string; fileName: string; fileSize: number }) => {
          const payload = {
            roomId: data.roomId,
            fileName: data.fileName,
            fileSize: data.fileSize,
            hostUsername: user.username,
          };
          socket.to(`room:${data.roomId}`).emit('local_video:started', payload);
          if (partnerId) {
            this.io.to(`user:${partnerId}`).emit('local_video:started', payload);
          }
        },
      );

      socket.on('local_video:stop', (data: { roomId: string }) => {
        const payload = {
          roomId: data.roomId,
          hostUsername: user.username,
        };
        socket.to(`room:${data.roomId}`).emit('local_video:stopped', payload);
        if (partnerId) {
          this.io.to(`user:${partnerId}`).emit('local_video:stopped', payload);
        }
      });

      socket.on(
        'local_video:offer',
        (data: { roomId: string; offer: any }) => {
          socket.to(`room:${data.roomId}`).emit('local_video:offer', {
            offer: data.offer,
            fromUsername: user.username,
          });
        },
      );

      socket.on(
        'local_video:answer',
        (data: { roomId: string; answer: any }) => {
          socket.to(`room:${data.roomId}`).emit('local_video:answer', {
            answer: data.answer,
            fromUsername: user.username,
          });
        },
      );

      socket.on(
        'local_video:ice_candidate',
        (data: { roomId: string; candidate: any }) => {
          socket.to(`room:${data.roomId}`).emit('local_video:ice_candidate', {
            candidate: data.candidate,
            fromUsername: user.username,
          });
        },
      );

      socket.on('local_video:request_offer', (data: { roomId: string }) => {
        socket.to(`room:${data.roomId}`).emit('local_video:offer_requested', {
          fromUsername: user.username,
        });
      });

      socket.on(
        'local_video:quality',
        (data: { roomId: string; quality: string }) => {
          socket.to(`room:${data.roomId}`).emit('local_video:quality_changed', {
            quality: data.quality,
            fromUsername: user.username,
          });
        },
      );

      // ─── 3c. Live Room Camera (WebRTC Signaling, no recording) ────
      socket.on('cam:join', (data: { roomId: string }) => {
        socket.to(`room:${data.roomId}`).emit('cam:peer_joined', {
          fromUsername: user.username,
        });
      });

      socket.on('cam:offer', (data: { roomId: string; offer: any }) => {
        socket.to(`room:${data.roomId}`).emit('cam:offer', {
          offer: data.offer,
          fromUsername: user.username,
        });
      });

      socket.on('cam:answer', (data: { roomId: string; answer: any }) => {
        socket.to(`room:${data.roomId}`).emit('cam:answer', {
          answer: data.answer,
          fromUsername: user.username,
        });
      });

      socket.on('cam:ice_candidate', (data: { roomId: string; candidate: any }) => {
        socket.to(`room:${data.roomId}`).emit('cam:ice_candidate', {
          candidate: data.candidate,
          fromUsername: user.username,
        });
      });

      socket.on('cam:leave', (data: { roomId: string }) => {
        socket.to(`room:${data.roomId}`).emit('cam:peer_left', {
          fromUsername: user.username,
        });
      });

      socket.on('cam:flip', (data: { roomId: string }) => {
        socket.to(`room:${data.roomId}`).emit('cam:flip_requested', {
          fromUsername: user.username,
        });
      });

      // ─── 4. Shared Interactive Canvas / Whiteboard ────────────────
      socket.on(
        'canvas:draw_stroke',
        (data: {
          roomId: string;
          x0: number;
          y0: number;
          x1: number;
          y1: number;
          color: string;
          size: number;
        }) => {
          socket.to(`room:${data.roomId}`).emit('canvas:partner_draw', {
            x0: data.x0,
            y0: data.y0,
            x1: data.x1,
            y1: data.y1,
            color: data.color,
            size: data.size,
          });
          if (partnerId) {
            this.io.to(`user:${partnerId}`).emit('canvas:partner_draw', {
              x0: data.x0,
              y0: data.y0,
              x1: data.x1,
              y1: data.y1,
              color: data.color,
              size: data.size,
            });
          }
        },
      );

      socket.on('canvas:clear', (data: { roomId: string }) => {
        this.io.to(`room:${data.roomId}`).emit('canvas:cleared', {
          byUsername: user.username,
        });
      });

      socket.on(
        'canvas:add_sticky',
        (data: { roomId: string; id: string; text: string; x: number; y: number; color: string }) => {
          this.io.to(`room:${data.roomId}`).emit('canvas:sticky_added', {
            ...data,
            authorName: user.username,
          });
        },
      );

      socket.on(
        'canvas:delete_sticky',
        (data: { roomId: string; id: string }) => {
          this.io.to(`room:${data.roomId}`).emit('canvas:sticky_deleted', {
            id: data.id,
          });
        },
      );

      // ─── 5. Couple Co-op Mini Games ───────────────────────────────
      socket.on(
        'game:action',
        (data: {
          roomId: string;
          gameType: string;
          actionType: string;
          payload: any;
        }) => {
          this.io.to(`room:${data.roomId}`).emit('game:synced_action', {
            gameType: data.gameType,
            actionType: data.actionType,
            payload: data.payload,
            fromUsername: user.username,
            fromUserId: user.userId,
            timestamp: Date.now(),
          });
          if (partnerId) {
            this.io.to(`user:${partnerId}`).emit('game:synced_action', {
              gameType: data.gameType,
              actionType: data.actionType,
              payload: data.payload,
              fromUsername: user.username,
              fromUserId: user.userId,
              timestamp: Date.now(),
            });
          }
        },
      );

      // ─── 6. Presence, Mood & Love Nudges ──────────────────────────
      socket.on('presence:status_update', async (data: { statusText: string; emoji?: string }) => {
        await presenceService.setCustomStatus(
          user.userId,
          data.statusText,
          data.emoji,
        );
        if (partnerId) {
          this.io.to(`user:${partnerId}`).emit('partner:custom_status', {
            userId: user.userId,
            customStatus: data.statusText,
            customEmoji: data.emoji,
            lastActive: new Date().toISOString(),
          });
        }
      });

      socket.on('presence:love_nudge', async (data?: { type?: string; message?: string }) => {
        if (!partnerId) return;

        const nudgeType = data?.type || 'heartbeat';
        const message = data?.message || 'sent you a heartbeat ❤️';

        logger.info(`Love nudge (${nudgeType}) sent from ${user.username} to partner ${partnerId}`);

        this.io.to(`user:${partnerId}`).emit('presence:love_nudge_received', {
          fromUserId: user.userId,
          fromUsername: user.username,
          type: nudgeType,
          message,
          timestamp: new Date().toISOString(),
        });
      });

      socket.on('presence:heartbeat', async () => {
        await presenceService.touchHeartbeat(user.userId);
      });

      // ─── 7. Disconnect Lifecycle ───────────────────────────────────
      socket.on('disconnect', async () => {
        logger.info(`🔌 Socket disconnected: ${user.username} (${socket.id})`);

        const { isCompletelyOffline, presence } = await presenceService.setUserOffline(
          user.userId,
          socket.id,
        );

        if (socket.data.roomId) {
          socket.to(`room:${socket.data.roomId}`).emit('room:user_left', {
            userId: user.userId,
            username: user.username,
            timestamp: new Date().toISOString(),
          });
        }

        if (isCompletelyOffline && partnerId) {
          this.io.to(`user:${partnerId}`).emit('partner:presence', {
            userId: user.userId,
            status: 'offline',
            lastActive: presence.lastActive,
          });
        }
      });
    });
  }
}
