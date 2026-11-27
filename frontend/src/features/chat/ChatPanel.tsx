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
  { text: 'Thinking of you right now 💭', color: 'from-pink-500/20 to-rose-500/30' },
  { text: "Can't wait to hold you in my arms 💕", color: 'from-rose-500/20 to-purple-500/30' },
  { text: 'You make my entire world brighter ✨', color: 'from-amber-500/20 to-rose-500/30' },
  { text: 'Sending you the warmest tight hug 🫂', color: 'from-purple-500/20 to-pink-500/30' },
  { text: 'Counting down the days until we meet ⏳', color: 'from-indigo-500/20 to-rose-500/30' },
  { text: 'Good morning, my sweet sunshine ☀️', color: 'from-yellow-500/20 to-orange-500/30' },
  { text: 'Sweet dreams & sleep well, my love 🌙', color: 'from-purple-900/40 to-indigo-900/40' },
  { text: 'I love you to the moon and back 🚀❤️', color: 'from-rose-600/30 to-pink-600/30' },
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

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  };

  // 1. Fetch chat history on mount
  useEffect(() => {
    chatApi
      .getMessages(roomId)
      .then((data) => {
        setMessages(data);
        setTimeout(() => scrollToBottom(false), 80);
      })
      .catch((err) => console.error('Failed to load chat history:', err));

    chatApi.markAsRead(roomId).catch(() => {});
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
    <div className="flex flex-col h-full w-full max-w-4xl mx-auto rounded-3xl bg-[#120B18]/95 border border-white/5 shadow-2xl backdrop-blur-xl overflow-hidden relative">
      {/* ─── Chat Header ────────────────────────────────────────────── */}
      <div className="px-5 py-3 border-b border-white/5 bg-[#170E20]/90 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-rose-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white shadow-sm">
            {partnerName.charAt(0)}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide">
              {partnerName}
            </h3>
            <p className="text-[11px] text-rose-300/80 font-medium">
              {isPartnerTyping ? (
                <span className="flex items-center gap-1 text-rose-400 font-bold">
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

        {/* Quick Love Notes Trigger */}
        <button
          onClick={() => setShowLoveNotes(!showLoveNotes)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
            showLoveNotes
              ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/30'
              : 'bg-rose-500/10 text-rose-300 border-rose-500/20 hover:bg-rose-500/20'
          }`}
        >
          <BookHeart className="w-4 h-4" />
          <span>Love Notes</span>
        </button>
      </div>

      {/* ─── Love Notes Drawer ──────────────────────────────────────── */}
      {showLoveNotes && (
        <div className="absolute top-14 inset-x-4 z-30 p-4 rounded-2xl bg-[#1A1026] border border-rose-500/30 shadow-2xl backdrop-blur-2xl animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5">
            <div className="flex items-center gap-2">
              <BookHeart className="w-4 h-4 text-rose-400" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Instant Romantic Notes
              </h4>
            </div>
            <button
              onClick={() => setShowLoveNotes(false)}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
            {LOVE_NOTE_PRESETS.map((note, idx) => (
              <button
                key={idx}
                onClick={() => handleSendLoveNote(note)}
                className={`p-3 rounded-xl bg-gradient-to-r ${note.color} border border-white/10 hover:border-rose-400/50 text-left text-xs font-medium text-slate-100 hover:text-white transition-all transform hover:scale-[1.01] active:scale-[0.98] shadow-sm flex items-center justify-between group`}
              >
                <span>{note.text}</span>
                <Heart className="w-3.5 h-3.5 text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Messages Stream ────────────────────────────────────────── */}
      <div className="flex-1 p-4 lg:p-6 overflow-y-auto space-y-4">
        {messages.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-8">
            <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-3 shadow-inner">
              <Heart className="w-8 h-8 fill-rose-500/20 animate-pulse" />
            </div>
            <h4 className="text-base font-serif font-bold text-white mb-1">
              Your Intimate Space
            </h4>
            <p className="text-xs text-slate-400 max-w-xs">
              Leave your first love note or sweet message for {partnerName}.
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
                      className={`p-4 rounded-3xl border shadow-lg relative overflow-hidden ${
                        isMe
                          ? 'bg-gradient-to-br from-rose-600/30 via-purple-600/30 to-[#22102C] border-rose-500/40 text-white'
                          : 'bg-gradient-to-br from-purple-600/30 via-rose-600/20 to-[#1A0E24] border-purple-500/40 text-white'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-300 mb-1.5">
                        <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400/30" />
                        <span>Love Note</span>
                      </div>
                      <p className="text-sm font-medium font-serif leading-relaxed italic">
                        "{msg.content}"
                      </p>
                      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-rose-200/70">
                        <span>{formatTime(msg.createdAt)}</span>
                        {isMe && <CheckCheck className="w-3 h-3 text-rose-300" />}
                      </div>
                    </div>
                  ) : (
                    /* Standard Text Bubble */
                    <div
                      className={`px-4 py-2.5 rounded-2xl shadow-sm text-xs sm:text-sm leading-relaxed ${
                        isMe
                          ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white rounded-br-xs'
                          : 'bg-[#1E1428] text-slate-100 border border-white/5 rounded-bl-xs'
                      }`}
                    >
                      <p className="break-words select-text">{msg.content}</p>
                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isMe ? 'text-rose-100/70' : 'text-slate-400'
                        }`}
                      >
                        <span>{formatTime(msg.createdAt)}</span>
                        {isMe && <CheckCheck className="w-3 h-3 text-rose-200" />}
                      </div>
                    </div>
                  )}

                  {/* Reaction Button & Picker Drawer */}
                  <button
                    onClick={() =>
                      setActiveReactionId(activeReactionId === msg._id ? null : msg._id)
                    }
                    className="absolute top-1 -right-7 sm:-right-8 p-1 rounded-full bg-[#20152C] border border-white/10 text-slate-400 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                    title="Add reaction"
                  >
                    <Smile className="w-3.5 h-3.5" />
                  </button>

                  {/* Reaction Popup Drawer */}
                  {activeReactionId === msg._id && (
                    <div className="absolute bottom-full mb-1 left-0 z-20 flex items-center gap-1 bg-[#1F142A] border border-white/10 rounded-full px-2 py-1 shadow-xl animate-in zoom-in-90">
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
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border transition-all ${
                            userReacted
                              ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                              : 'bg-white/5 border-white/5 text-slate-300 hover:bg-white/10'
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
          <div className="flex items-center gap-2 text-xs text-slate-300 italic animate-in fade-in py-1">
            <div className="w-6 h-6 rounded-full bg-purple-500/20 flex items-center justify-center text-[10px] text-purple-300">
              {partnerName.charAt(0)}
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-[#1E1428] border border-rose-500/20 flex items-center gap-1.5 shadow-sm">
              <span className="text-[11px] text-rose-300 not-italic font-medium">{partnerName} is typing</span>
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ─── Emoji Quick Bar ────────────────────────────────────────── */}
      {showEmojiPicker && (
        <div className="px-4 py-2 bg-[#170E20] border-t border-white/5 flex items-center gap-2 overflow-x-auto flex-shrink-0">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              onClick={() => setInput((prev) => prev + emoji)}
              className="text-lg hover:scale-125 transition-transform p-1 cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* ─── Input Bar ──────────────────────────────────────────────── */}
      <form
        onSubmit={handleSendMessage}
        className="p-3 lg:p-4 bg-[#140C1A] border-t border-white/5 flex items-center gap-2 flex-shrink-0"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          className={`p-2.5 rounded-xl border transition-all ${
            showEmojiPicker
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
              : 'bg-white/5 text-slate-400 hover:text-white border-white/5 hover:bg-white/10'
          }`}
          title="Toggle emojis"
        >
          <Smile className="w-5 h-5" />
        </button>

        <input
          type="text"
          value={input}
          onChange={handleInputChange}
          placeholder={`Write something sweet to ${partnerName}...`}
          className="flex-1 bg-[#1C1224] border border-white/10 focus:border-rose-500/50 rounded-2xl px-4 py-3 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none transition-all"
        />

        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className="px-4 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-lg shadow-rose-500/20 flex items-center gap-1.5 transition-all transform active:scale-95"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
};
