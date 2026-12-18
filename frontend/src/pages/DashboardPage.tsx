import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Check, Link2, Heart, LogOut, RefreshCw, KeyRound } from 'lucide-react';
import { Avatar, PresenceDot } from '@/components/ui/Avatar';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/features/auth/authStore';
import { authApi } from '@/features/auth/authApi';
import { coupleApi } from '@/features/couple/coupleApi';
import { initSocket } from '@/services/socket';
import { copyToClipboard, formatLastSeen } from '@/utils/cn';
import type { CoupleData, InviteData } from '@/types';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const [coupleData, setCoupleData] = useState<CoupleData | null>(null);
  const [coupleLoading, setCoupleLoading] = useState(true);

  const [inviteData, setInviteData] = useState<InviteData | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [enterCode, setEnterCode] = useState('');
  const [enterLoading, setEnterLoading] = useState(false);
  const [enterError, setEnterError] = useState('');

  // Load couple data on mount
  useEffect(() => {
    const loadCouple = async () => {
      try {
        const data = await coupleApi.getCouple();
        setCoupleData(data);
      } catch {
        // 404 = not in a couple — that's fine
        setCoupleData(null);
      } finally {
        setCoupleLoading(false);
      }
    };
    loadCouple();

    const socket = initSocket();
    const handleCoupleConnected = async () => {
      try {
        const data = await coupleApi.getCouple();
        setCoupleData(data);
      } catch {
        // Ignore if fetch fails; user can refresh
      }
    };
    socket?.on('couple:connected', handleCoupleConnected);

    return () => {
      socket?.off('couple:connected', handleCoupleConnected);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } finally {
      logout();
      navigate('/login');
    }
  };

  const handleGenerateInvite = async () => {
    setInviteLoading(true);
    try {
      const data = await coupleApi.generateInvite();
      setInviteData(data);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      console.error(axiosErr?.response?.data?.error);
    } finally {
      setInviteLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!inviteData) return;
    const ok = await copyToClipboard(inviteData.code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enterCode.trim()) {
      setEnterError('Please enter an invite code');
      return;
    }
    setEnterLoading(true);
    setEnterError('');
    try {
      await coupleApi.acceptInvite(enterCode.toUpperCase().trim());
      const data = await coupleApi.getCouple();
      setCoupleData(data);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; code?: string } } };
      const code = axiosErr?.response?.data?.code;
      if (code === 'INVALID_CODE') {
        setEnterError('Invalid or expired invite code');
      } else if (code === 'SELF_INVITE') {
        setEnterError("You can't use your own invite code");
      } else if (code === 'ALREADY_COUPLED') {
        setEnterError('You are already connected with someone');
      } else {
        setEnterError(axiosErr?.response?.data?.error ?? 'Something went wrong');
      }
    } finally {
      setEnterLoading(false);
    }
  };

  if (coupleLoading) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-base-900)' }}>
        <div className="spinner spinner-lg" />
      </div>
    );
  }

  return (
    <div className="db-root">
      {/* ─── Topbar ─── */}
      <header className="db-header">
        <span className="db-logo">
          <Logo size={20} className="flex-shrink-0" />
          <span className="truncate">TogetherSpace</span>
        </span>
        <div className="db-actions">
          {user && (
            <div className="db-user">
              <Avatar name={user.name} src={user.avatar} size="sm" />
              <span className="db-username">{user.name}</span>
            </div>
          )}
          <button onClick={handleLogout} title="Sign out" className="db-logout">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="db-main">
        {coupleData ? (
          <CoupledView coupleData={coupleData} onEnterRoom={() => navigate(`/room/${coupleData.roomId}`)} />
        ) : (
          <UncoupledView
            inviteData={inviteData}
            inviteLoading={inviteLoading}
            copied={copied}
            enterCode={enterCode}
            enterLoading={enterLoading}
            enterError={enterError}
            onGenerateInvite={handleGenerateInvite}
            onCopyCode={handleCopyCode}
            onEnterCodeChange={(v) => { setEnterCode(v); setEnterError(''); }}
            onAcceptInvite={handleAcceptInvite}
          />
        )}
      </main>

      <style>{`
        .db-root {
          height: 100%;
          min-height: 100%;
          width: 100%;
          background: var(--color-base-900);
          position: relative;
          overflow-y: auto;
          overflow-x: hidden;
        }
        .db-header {
          position: sticky;
          top: 0;
          z-index: 10;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: max(12px, env(safe-area-inset-top)) clamp(14px, 4vw, 32px) 12px;
          border-bottom: 1px solid #E8E4DD;
          background: #FFFFFF;
        }
        .db-logo {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          flex-shrink: 1;
          color: #1B1A17;
          font-family: 'Fraunces', Georgia, serif;
          font-size: clamp(18px, 4vw, 22px);
          font-weight: 600;
          letter-spacing: -0.02em;
        }
        .db-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }
        .db-user {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .db-username {
          font-size: 14px;
          color: var(--color-text-secondary);
          font-weight: 500;
          white-space: nowrap;
        }
        .db-logout {
          background: transparent;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          padding: 9px;
          min-width: 38px;
          min-height: 38px;
          color: var(--color-text-muted);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: color 200ms var(--ease-out-quart),
                      border-color 200ms var(--ease-out-quart),
                      background 200ms var(--ease-out-quart);
          -webkit-tap-highlight-color: transparent;
        }
        .db-logout:hover {
          color: var(--color-danger);
          border-color: rgba(239,68,68,0.4);
          background: rgba(239,68,68,0.06);
        }
        .db-main {
          position: relative;
          z-index: 1;
          max-width: 960px;
          margin: 0 auto;
          padding: clamp(28px, 6vw, 60px) clamp(16px, 4vw, 32px);
          padding-bottom: max(clamp(28px, 6vw, 60px), env(safe-area-inset-bottom));
        }
        @media (max-width: 480px) {
          .db-username { display: none; }
        }
      `}</style>
    </div>
  );
};

/* ══════════════════════════════════════════════════
   COUPLED VIEW
   ══════════════════════════════════════════════════ */
interface CoupledViewProps {
  coupleData: CoupleData;
  onEnterRoom: () => void;
}

const CoupledView: React.FC<CoupledViewProps> = ({ coupleData, onEnterRoom }) => {
  const { partner } = coupleData;
  return (
    <div className="coupled-view">
      <div className="animate-fade-up" style={{ textAlign: 'center' }}>
        <p className="eyebrow">Your Space</p>
        <h1 className="coupled-title">Our Space</h1>
      </div>

      <div className="card partner-card animate-fade-up animate-fade-up-delay-1">
        <Avatar name={partner.name} src={partner.avatar} size="xl" status={partner.status} showRing />
        <div>
          <p className="partner-name">{partner.name}</p>
          <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>@{partner.username}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <PresenceDot status={partner.status} />
          <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>
            {partner.status === 'offline' ? formatLastSeen(partner.lastSeen) : partner.status}
          </span>
        </div>
      </div>

      <Button variant="primary" size="lg" onClick={onEnterRoom}
        className="animate-fade-up animate-fade-up-delay-2"
        style={{ width: '100%', maxWidth: 320, fontSize: 16 }}>
        <Heart size={18} style={{ marginRight: 4 }} />
        Enter Our Space
      </Button>
      <p className="animate-fade-up animate-fade-up-delay-3" style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>
        Your private room is ready.
      </p>

      <style>{`
        .coupled-view { display: flex; flex-direction: column; align-items: center; text-align: center; gap: clamp(20px,4vw,40px); }
        .eyebrow { color: var(--color-text-muted); font-size: 12px; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 8px; }
        .coupled-title { font-family: 'Fraunces', Georgia, serif; font-size: clamp(28px,6vw,44px); font-weight: 500; letter-spacing: -.02em; color: var(--color-text-primary); }
        .partner-card { padding: clamp(24px,5vw,40px) clamp(28px,6vw,56px); display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%; max-width: 320px; }
        .partner-name { font-family: 'DM Sans', sans-serif; font-size: 18px; font-weight: 600; color: var(--color-text-primary); margin-bottom: 4px; }
      `}</style>
    </div>
  );
};

/* ══════════════════════════════════════════════════
   UNCOUPLED VIEW
   ══════════════════════════════════════════════════ */
interface UncoupledViewProps {
  inviteData: InviteData | null;
  inviteLoading: boolean;
  copied: boolean;
  enterCode: string;
  enterLoading: boolean;
  enterError: string;
  onGenerateInvite: () => void;
  onCopyCode: () => void;
  onEnterCodeChange: (v: string) => void;
  onAcceptInvite: (e: React.FormEvent) => void;
}

const UncoupledView: React.FC<UncoupledViewProps> = ({
  inviteData, inviteLoading, copied, enterCode, enterLoading, enterError,
  onGenerateInvite, onCopyCode, onEnterCodeChange, onAcceptInvite,
}) => {
  return (
    <div className="uncoupled-view">
      <div className="animate-fade-up" style={{ textAlign: 'center' }}>
        <p className="eyebrow-u">Welcome to TogetherSpace</p>
        <h1 className="uncoupled-title">Connect with your partner</h1>
        <p className="uncoupled-sub">Invite your partner or enter their invite code to create your shared space.</p>
      </div>

      <div className="couple-panels">
        {/* Panel 1 — Invite Partner */}
        <div className="card couple-panel animate-fade-up animate-fade-up-delay-1">
          <div style={{ marginBottom: 22 }}>
            <div className="panel-icon">
              <Link2 size={20} />
            </div>
            <h3 className="panel-title">Invite your partner</h3>
            <p className="panel-desc">Generate a code and share it with your partner.</p>
          </div>
          {inviteData ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="code-display">{inviteData.code}</div>
              <p style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Expires in 24 hours</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="primary" onClick={onCopyCode} style={{ flex: 1, fontSize: 13 }}>
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? 'Copied!' : 'Copy code'}
                </Button>
                <Button variant="secondary" onClick={onGenerateInvite} style={{ padding: '10px 12px' }} title="Regenerate">
                  <RefreshCw size={15} />
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="primary" loading={inviteLoading} onClick={onGenerateInvite} style={{ width: '100%' }}>
              <Link2 size={16} />
              Generate invite code
            </Button>
          )}
        </div>

        {/* Panel 2 — Enter Code */}
        <div className="card couple-panel animate-fade-up animate-fade-up-delay-2">
          <div style={{ marginBottom: 22 }}>
            <div className="panel-icon">
              <KeyRound size={20} />
            </div>
            <h3 className="panel-title">Enter invite code</h3>
            <p className="panel-desc">Have a code from your partner? Enter it here.</p>
          </div>
          <form onSubmit={onAcceptInvite} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Input
              id="invite-code" name="inviteCode" label="" type="text"
              placeholder="Enter code e.g. AB3X7Y9Z" value={enterCode}
              onChange={(e) => onEnterCodeChange(e.target.value.toUpperCase())}
              error={enterError}
              style={{ textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'monospace', fontSize: 16 }}
              maxLength={10}
            />
            <Button type="submit" variant="secondary" loading={enterLoading} style={{ width: '100%' }}>
              <Heart size={15} />
              Connect
            </Button>
          </form>
        </div>
      </div>

      <style>{`
        .uncoupled-view { display: flex; flex-direction: column; align-items: center; gap: clamp(24px,5vw,48px); width: 100%; }
        .eyebrow-u { color: var(--color-text-muted); font-size: 12px; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 10px; }
        .uncoupled-title { font-family: 'Fraunces', Georgia, serif; font-size: clamp(24px,5vw,38px); font-weight: 500; letter-spacing: -.02em; color: var(--color-text-primary); margin-bottom: 12px; }
        .uncoupled-sub { color: var(--color-text-secondary); font-size: clamp(14px,2vw,15px); max-width: 400px; margin: 0 auto; line-height: 1.6; }
        .couple-panels { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; width: 100%; max-width: 740px; }
        .couple-panel { padding: clamp(20px,4vw,32px); }
        .panel-icon { width: 40px; height: 40px; border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; margin-bottom: 14px; background: var(--color-base-800); border: 1px solid var(--color-border); color: var(--color-text-primary); }
        .panel-title { font-family: 'DM Sans', sans-serif; font-size: 17px; font-weight: 600; color: var(--color-text-primary); margin-bottom: 6px; }
        .panel-desc { font-size: 14px; color: var(--color-text-secondary); line-height: 1.5; }
        .code-display { background: var(--color-base-800); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 14px; font-family: 'JetBrains Mono', monospace; font-size: 22px; font-weight: 600; letter-spacing: .18em; color: var(--color-text-primary); text-align: center; word-break: break-all; }
        @media (max-width: 600px) {
          .couple-panels { grid-template-columns: 1fr !important; max-width: 100%; }
        }
      `}</style>
    </div>
  );
};
