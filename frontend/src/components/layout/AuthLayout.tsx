import React from 'react';

interface AuthLayoutProps {
  children: React.ReactNode;
}

/**
 * Auth Layout — asymmetric editorial design
 * Desktop: two columns (brand panel left, form right)
 * Mobile: single column stacked, form at top center
 */
export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  return (
    <div className="auth-layout">
      {/* ─── Left panel — Brand / Editorial ─── */}
      <div className="auth-brand-panel">
        {/* Ambient blobs */}
        <div
          className="ambient-blob ambient-blob-pink"
          style={{ width: 400, height: 400, top: -100, left: -100 }}
        />
        <div
          className="ambient-blob ambient-blob-purple"
          style={{ width: 350, height: 350, bottom: -50, right: -80 }}
        />

        {/* Content */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Logo mark */}
          <div className="animate-fade-up auth-logo">
            <span className="auth-logo-text">
              Together<span className="auth-logo-space">Space</span>
            </span>
          </div>

          {/* Headline */}
          <div className="animate-fade-up animate-fade-up-delay-1 auth-headline-block">
            <h1 className="auth-headline">
              Distance<br />
              <span className="gradient-text">disappears.</span>
            </h1>
            <p className="auth-subtext">
              One private room. Just the two of you. Watch together, talk together, be together — wherever you are.
            </p>
          </div>

          {/* Feature list */}
          <div
            className="animate-fade-up animate-fade-up-delay-2 auth-features"
          >
            {[
              { icon: '💬', text: 'Real-time chat together' },
              { icon: '📹', text: 'Video calls, side by side' },
              { icon: '🎬', text: 'Watch YouTube in sync' },
            ].map((item) => (
              <div key={item.text} className="auth-feature-item">
                <span style={{ fontSize: 18 }}>{item.icon}</span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>

          {/* Floating heart decoration */}
          <div
            className="animate-float auth-float-heart"
          >
            ❤
          </div>
        </div>
      </div>

      {/* ─── Right panel — Form ─── */}
      <div className="auth-form-panel">
        <div
          className="ambient-blob ambient-blob-purple"
          style={{ width: 300, height: 300, top: -80, right: -80, opacity: 0.5 }}
        />
        <div className="auth-form-inner">
          {children}
        </div>
      </div>

      {/* Responsive CSS */}
      <style>{`
        .auth-layout {
          min-height: 100dvh;
          display: grid;
          grid-template-columns: 1fr 1fr;
          background: var(--color-base-900);
          position: relative;
          overflow: hidden;
        }

        .auth-brand-panel {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 60px 64px;
          overflow: hidden;
        }

        .auth-logo {
          margin-bottom: 48px;
        }

        .auth-logo-text {
          font-size: 36px;
          font-family: 'Outfit', sans-serif;
          font-weight: 800;
          background: var(--gradient-brand);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          letter-spacing: -0.03em;
        }

        .auth-logo-space {
          -webkit-text-fill-color: var(--color-text-primary);
        }

        .auth-headline {
          font-size: clamp(32px, 3.5vw, 52px);
          font-family: 'Outfit', sans-serif;
          font-weight: 800;
          line-height: 1.1;
          margin-bottom: 20px;
          color: var(--color-text-primary);
          letter-spacing: -0.03em;
        }

        .auth-subtext {
          font-size: 17px;
          color: var(--color-text-secondary);
          line-height: 1.65;
          max-width: 360px;
        }

        .auth-features {
          margin-top: 56px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .auth-feature-item {
          display: flex;
          align-items: center;
          gap: 12px;
          color: var(--color-text-secondary);
          font-size: 14px;
        }

        .auth-float-heart {
          position: absolute;
          right: -20px;
          top: 30%;
          font-size: 64px;
          opacity: 0.08;
          pointer-events: none;
          user-select: none;
        }

        .auth-form-panel {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 60px 64px;
          border-left: 1px solid var(--color-border-subtle);
          position: relative;
          overflow-y: auto;
        }

        .auth-form-inner {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: 440px;
          margin: 0 auto;
        }

        /* ─── Tablet ─── */
        @media (max-width: 1024px) {
          .auth-brand-panel {
            padding: 40px 40px;
          }
          .auth-form-panel {
            padding: 40px 40px;
          }
          .auth-logo-text {
            font-size: 28px;
          }
          .auth-logo {
            margin-bottom: 32px;
          }
          .auth-features {
            margin-top: 36px;
          }
        }

        /* ─── Mobile ─── */
        @media (max-width: 768px) {
          .auth-layout {
            grid-template-columns: 1fr !important;
            grid-template-rows: auto 1fr;
          }

          /* Brand panel becomes a compact header strip */
          .auth-brand-panel {
            padding: 28px 20px 24px !important;
            justify-content: flex-start;
          }

          .auth-logo {
            margin-bottom: 0 !important;
          }

          .auth-logo-text {
            font-size: 26px !important;
          }

          /* Hide heavy content on mobile */
          .auth-headline-block,
          .auth-features,
          .auth-float-heart {
            display: none !important;
          }

          /* Form panel fills remaining space */
          .auth-form-panel {
            padding: 28px 20px max(28px, env(safe-area-inset-bottom)) !important;
            border-left: none !important;
            border-top: 1px solid var(--color-border-subtle) !important;
            justify-content: flex-start;
          }

          .auth-form-inner {
            max-width: 100%;
          }
        }

        /* ─── Small phones ─── */
        @media (max-width: 390px) {
          .auth-brand-panel {
            padding: 20px 16px 18px !important;
          }
          .auth-form-panel {
            padding: 22px 16px max(20px, env(safe-area-inset-bottom)) !important;
          }
        }
      `}</style>
    </div>
  );
};
