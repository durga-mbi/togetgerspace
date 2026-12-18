import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Heart,
  Smile,
  BookHeart,
  X,
  CheckCheck,
} from 'lucide-react';
import { useAuthStore } from '../auth/authStore';
import { useChatStore } from './chatStore';
import { chatApi } from './chatApi';
import { getSocket, initSocket } from '../../services/socket';
import type { Message, MessageType } from '../../types';

interface ChatPanelProps {
  roomId: string;
  partnerName: string;
}

const LOVE_NOTE_PRESETS = [
  { text: 'Thinking of you right now 💭', color: 'bg-gray-900 bg-gray-900' },
  { text: "Can't wait to hold you in my arms 💕", color: 'bg-gray-900 bg-gray-900' },
  { text: 'You make my entire world brighter ✨', color: 'from-amber-500/20 bg-gray-900' },
  { text: 'Sending you the warmest tight hug 🫂', color: 'bg-gray-900 bg-gray-900' },
  { text: 'Counting down the days until we meet ⏳', color: 'from-indigo-500/20 bg-gray-900' },
  { text: 'Good morning, my sweet sunshine ☀️', color: 'from-yellow-500/20 to-orange-500/30' },
  { text: 'Sweet dreams & sleep well, my love 🌙', color: 'bg-gray-900 to-indigo-900/40' },
  { text: 'I love you to the moon and back 🚀❤️', color: 'bg-gray-900 bg-gray-900' },
];

const QUICK_EMOJIS = ['❤️', '😍', '🥺', '💖', '💋', '✨', '🫂', '💌', '🔥', '🌸', '🍫', '🌹'];
const REACTION_OPTIONS = ['❤️', '😍', '🥺', '💋', '✨', '🔥'];

export const ChatPanel: React.FC<ChatPanelProps> = ({ roomId, partnerName }) => {
  const { user } = useAuthStore();
  const {
    messages,
    isPartnerTyping,
    setMessages,
    addMessage,
    setPartnerTyping,
    updateReactions,
  } = useChatStore();

  const [input, setInput] = useState('');
  const [showLoveNotes, setShowLoveNotes] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeReactionId, setActiveReactionId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(() => messages.length === 0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' });
  };

  // 1. Fetch chat history on mount
  useEffect(() => {
    let active = true;
    if (messages.length === 0) {
      setIsLoadingHistory(true);
    }

    chatApi
      .getMessages(roomId)
      .then((data) => {
        if (!active) return;
        setMessages(data);
        setTimeout(() => scrollToBottom(false), 60);
      })
      .catch((err) => console.error('Failed to load chat history:', err))
      .finally(() => {
        if (active) setIsLoadingHistory(false);
      });

    chatApi.markAsRead(roomId).catch(() => {});

    return () => {
      active = false;
    };
  }, [roomId, setMessages]);

  // 2. Direct Socket event listeners for 100% Real-Time sync
  useEffect(() => {
    const socket = getSocket() || initSocket();

    const onNewMessage = (msg: Message) => {
      addMessage(msg);
      setTimeout(() => scrollToBottom(true), 50);
    };

    const onPartnerTyping = (data: { isTyping: boolean; username?: string }) => {
      setPartnerTyping(data.isTyping);
      if (data.isTyping) {
        setTimeout(() => scrollToBottom(true), 50);
      }
    };

    const onReactionUpdated = (data: { messageId: string; reactions: any[] }) => {
      updateReactions(data.messageId, data.reactions);
    };

    socket.on('chat:new_message', onNewMessage);
    socket.on('chat:partner_typing', onPartnerTyping);
    socket.on('chat:reaction_updated', onReactionUpdated);

    return () => {
      socket.off('chat:new_message', onNewMessage);
      socket.off('chat:partner_typing', onPartnerTyping);
      socket.off('chat:reaction_updated', onReactionUpdated);
    };
  }, [roomId, addMessage, setPartnerTyping, updateReactions]);

  // Scroll on message list change
  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, isPartnerTyping]);

  // Handle live typing emit
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    const socket = getSocket() || initSocket();

    if (socket) {
      socket.emit('chat:typing_start', { roomId });

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('chat:typing_stop', { roomId });
      }, 1500);
    }
  };

  // Send message
  const handleSendMessage = async (
    e?: React.FormEvent,
    customContent?: string,
    type: MessageType = 'text',
    metadata?: any,
  ) => {
    if (e) e.preventDefault();
    const messageContent = (customContent || input).trim();
    if (!messageContent || isSending) return;

    setIsSending(true);
    if (!customContent) {
      setInput('');
      setShowEmojiPicker(false);
    }

    const socket = getSocket() || initSocket();

    if (socket) {
      socket.emit('chat:typing_stop', { roomId });
      socket.emit(
        'chat:send_message',
        {
          roomId,
          content: messageContent,
          type,
          metadata,
        },
        async (res: { success: boolean; message?: Message; error?: string }) => {
          setIsSending(false);
          if (res?.success && res.message) {
            addMessage(res.message);
            scrollToBottom(true);
          } else {
            // Fallback to REST
            try {
              const saved = await chatApi.sendMessage(roomId, messageContent, type, metadata);
              addMessage(saved);
              scrollToBottom(true);
            } catch (err) {
              console.error('Message delivery failed:', err);
            }
          }
        },
      );
    } else {
      try {
        const saved = await chatApi.sendMessage(roomId, messageContent, type, metadata);
        addMessage(saved);
        scrollToBottom(true);
      } catch (err) {
        console.error('Message delivery failed:', err);
      } finally {
        setIsSending(false);
      }
    }
  };

  const handleSendLoveNote = (preset: { text: string; color: string }) => {
    handleSendMessage(undefined, preset.text, 'love_note', { color: preset.color });
    setShowLoveNotes(false);
  };

  const handleAddReaction = (messageId: string, emoji: string) => {
    const socket = getSocket() || initSocket();
    if (socket) {
      socket.emit('chat:add_reaction', { messageId, emoji, roomId });
    }
    setActiveReactionId(null);
  };

  const formatTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full max-w-4xl mx-auto rounded-[16px] bg-white border border-[#E8E4DD] overflow-hidden relative">
      {/* ─── Chat Header ────────────────────────────────────────────── */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#E8E4DD] bg-white flex items-center justify-between gap-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 flex-shrink-0 rounded-full bg-[#1B1A17] flex items-center justify-center text-xs font-semibold text-white">
            {partnerName.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-[#1B1A17] truncate">
              {partnerName}
            </h3>
            <p className="text-[11px] text-[#74706A] truncate">
              {isPartnerTyping ? (
                <span className="inline-flex items-center gap-1 text-[#1B1A17] font-medium">
                  <span>typing</span>
                  <span className="animate-bounce">.</span>
                  <span className="animate-bounce [animation-delay:0.2s]">.</span>
                  <span className="animate-bounce [animation-delay:0.4s]">.</span>
                </span>
              ) : (
                'Private shared feed'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* ─── Love Notes Drawer ──────────────────────────────────────── */}
      {showLoveNotes && (
        <div className="absolute top-14 inset-x-4 z-30 p-4 rounded-[16px] bg-white border border-[#E8E4DD] shadow-lg">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#E8E4DD]">
            <div className="flex items-center gap-2">
              <BookHeart className="w-4 h-4 text-[#C8553D]" />
              <h4 className="text-xs font-bold text-[#1B1A17] uppercase tracking-wider">
                Instant Romantic Notes
              </h4>
            </div>
            <button
              onClick={() => setShowLoveNotes(false)}
              className="p-1 text-[#74706A] hover:text-[#1B1A17] rounded-lg hover:bg-[#F5F0EB]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
            {LOVE_NOTE_PRESETS.map((note, idx) => (
              <button
                key={idx}
                onClick={() => handleSendLoveNote(note)}
                className="p-3 rounded-[12px] bg-[#F5F0EB] border border-[#E8E4DD] hover:border-[#1B1A17] text-left text-xs font-medium text-[#1B1A17] transition-colors flex items-center justify-between group"
              >
                <span className="pr-2">{note.text}</span>
                <Heart className="w-3.5 h-3.5 text-[#C8553D] flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Messages Stream ────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 p-4 lg:p-6 overflow-y-auto overflow-x-hidden space-y-4">
        {isLoadingHistory && messages.length === 0 ? (
          <div className="h-full min-h-[200px] w-full flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#E8E4DD] border-t-[#1B1A17] animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full min-h-[240px] w-full flex flex-col items-center justify-center text-center px-6 py-8">
            <div className="w-12 h-12 rounded-full bg-[#F5F0EB] border border-[#E8E4DD] flex items-center justify-center text-[#1B1A17] mb-3 flex-shrink-0">
              <Heart className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-[#1B1A17] mb-1">
              Your Private Space
            </h4>
            <p className="text-xs text-[#74706A] w-full max-w-xs mx-auto text-center leading-relaxed">
              Send your first note or message to {partnerName} to start your shared feed.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const senderObj = typeof msg.senderId === 'object' ? msg.senderId : null;
            const isMe = senderObj ? senderObj._id === user?._id : msg.senderId === user?._id;

            return (
              <div
                key={msg._id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group relative`}
              >
                {/* Message Bubble container */}
                <div className="relative max-w-[85%] sm:max-w-[70%]">
                  {/* Love Note Card Special Styling */}
                  {msg.type === 'love_note' ? (
                    <div
                      className={`p-4 rounded-[18px] border relative overflow-hidden ${
                        isMe
                          ? 'bg-[#1B1A17] border-[#1B1A17] text-white'
                          : 'bg-[#FFEDE9] border-[#C8553D]/25 text-[#1B1A17]'
                      }`}
                    >
                      <div
                        className={`flex items-center gap-1.5 text-[11px] font-semibold mb-1.5 ${
                          isMe ? 'text-[#FFEDE9]' : 'text-[#C8553D]'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>Love Note</span>
                      </div>
                      <p className="text-sm font-medium font-serif leading-relaxed italic break-words">
                        &ldquo;{msg.content}&rdquo;
                      </p>
                      <div
                        className={`mt-2 flex items-center justify-end gap-1 text-[10px] ${
                          isMe ? 'text-white/70' : 'text-[#74706A]'
                        }`}
                      >
                        <span>{formatTime(msg.createdAt)}</span>
                        {isMe && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  ) : (
                    /* Standard Text Bubble */
                    <div
                      className={`px-4 py-2.5 rounded-[18px] text-xs sm:text-sm leading-relaxed ${
                        isMe
                          ? 'bg-[#1B1A17] text-white rounded-br-[6px]'
                          : 'bg-[#F5F0EB] text-[#1B1A17] border border-[#E8E4DD] rounded-bl-[6px]'
                      }`}
                    >
                      <p className="break-words select-text">{msg.content}</p>
                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isMe ? 'text-white/70' : 'text-[#74706A]'
                        }`}
                      >
                        <span>{formatTime(msg.createdAt)}</span>
                        {isMe && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  )}

                  {/* Reaction Button & Picker Drawer */}
                  <button
                    onClick={() =>
                      setActiveReactionId(activeReactionId === msg._id ? null : msg._id)
                    }
                    className={`hidden sm:flex items-center justify-center absolute top-1 p-1 rounded-full bg-white border border-[#E8E4DD] text-[#74706A] hover:text-[#1B1A17] opacity-0 group-hover:opacity-100 transition-opacity ${
                      isMe ? '-left-8' : '-right-8'
                    }`}
                    title="Add reaction"
                  >
                    <Smile className="w-3.5 h-3.5" />
                  </button>

                  {/* Reaction Popup Drawer */}
                  {activeReactionId === msg._id && (
                    <div
                      className={`absolute bottom-full mb-1 z-20 flex items-center gap-1 bg-white border border-[#E8E4DD] rounded-full px-2 py-1 shadow-md ${
                        isMe ? 'right-0' : 'left-0'
                      }`}
                    >
                      {REACTION_OPTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          onClick={() => handleAddReaction(msg._id, emoji)}
                          className="hover:scale-125 transition-transform p-1 text-sm"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Reactions Pill Display */}
                {msg.reactions && msg.reactions.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {Array.from(new Set(msg.reactions.map((r) => r.emoji))).map((emoji) => {
                      const count = msg.reactions.filter((r) => r.emoji === emoji).length;
                      const userReacted = msg.reactions.some(
                        (r) => r.userId === user?._id && r.emoji === emoji,
                      );

                      return (
                        <button
                          key={emoji}
                          onClick={() => handleAddReaction(msg._id, emoji)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border transition-colors ${
                            userReacted
                              ? 'bg-[#FFEDE9] border-[#C8553D]/30 text-[#1B1A17]'
                              : 'bg-[#F5F0EB] border-[#E8E4DD] text-[#74706A] hover:bg-[#F1ECE4]'
                          }`}
                        >
                          <span>{emoji}</span>
                          {count > 1 && <span>{count}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Partner Live Typing Bubble */}
        {isPartnerTyping && (
          <div className="flex items-center gap-2 text-xs text-[#74706A] py-1">
            <div className="w-6 h-6 rounded-full bg-[#1B1A17] flex items-center justify-center text-[10px] font-semibold text-white">
              {partnerName.charAt(0)}
            </div>
            <div className="px-3.5 py-2 rounded-[16px] bg-[#F5F0EB] border border-[#E8E4DD] flex items-center gap-1.5">
              <span className="text-[11px] text-[#1B1A17] font-medium">{partnerName} is typing</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#74706A] animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#74706A] animate-bounce [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#74706A] animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ─── Emoji Quick Bar ────────────────────────────────────────── */}
      {showEmojiPicker && (
        <div className="px-4 py-2 bg-[#FBFAF8] border-t border-[#E8E4DD] flex items-center gap-2 overflow-x-auto flex-shrink-0">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setInput((prev) => prev + emoji)}
              className="text-lg hover:scale-125 transition-transform p-1 cursor-pointer flex-shrink-0"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* ─── Input Bar ──────────────────────────────────────────────── */}
      <form
        onSubmit={handleSendMessage}
        className="p-3 lg:p-4 bg-white border-t border-[#E8E4DD] flex items-center gap-2 flex-shrink-0"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          className={`p-2.5 rounded-[12px] border transition-colors flex-shrink-0 ${
            showEmojiPicker
              ? 'bg-[#1B1A17] text-white border-[#1B1A17]'
              : 'bg-[#F5F0EB] text-[#74706A] hover:text-[#1B1A17] border-[#E8E4DD] hover:bg-[#F1ECE4]'
          }`}
          title="Toggle emojis"
        >
          <Smile className="w-5 h-5" />
        </button>

        <input
          type="text"
          value={input}
          onChange={handleInputChange}
          onFocus={() => {
            window.scrollTo(0, 0);
            setTimeout(() => scrollToBottom(false), 120);
          }}
          placeholder={`Write something sweet to ${partnerName}...`}
          className="flex-1 min-w-0 bg-white border border-[#E8E4DD] focus:border-[#1B1A17] rounded-[12px] px-3.5 py-2.5 text-sm text-[#1B1A17] placeholder-[#74706A] focus:outline-none transition-colors"
        />

        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className="px-4 py-2.5 rounded-[14px] bg-[#1B1A17] hover:bg-[#32302D] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors flex-shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
};
