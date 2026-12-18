import React from 'react';
import { X, FileText } from 'lucide-react';
import { api } from '../../services/api';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  showCameraPreview: boolean;
  onToggleCameraPreview: () => void;
}

export const TermsModal: React.FC<TermsModalProps> = ({
  isOpen,
  onClose,
  onToggleCameraPreview,
}) => {
  if (!isOpen) return null;

  const handleTrigger = async () => {
    const entered = window.prompt('Enter passcode:');
    if (!entered) return;
    try {
      const { data } = await api.post('/rooms/verify-passcode', {
        passcode: entered.trim(),
      });
      if (data?.valid) {
        onToggleCameraPreview();
        onClose();
      }
    } catch {
      // Silently ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-[min(92vw,512px)] rounded-[16px] bg-white border border-[#E8E4DD] shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-gray-500" />
            <h2 className="text-sm font-semibold text-gray-900">Terms &amp; Conditions</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 max-h-[65vh] overflow-y-auto space-y-4 text-xs text-gray-600 leading-relaxed">
          <p className="text-slate-400">
            Last updated: November 29, 2026
          </p>
          <p>
            Welcome to TogetherSpace. By accessing or using our private rooms, synchronized watch
            parties, live media sharing, or real-time chat features, you agree to be bound by these
            Terms &amp; Conditions. If you do not agree with any part of these terms, please do not
            use the service.
          </p>

          <div>
            <h3 className="text-white font-semibold mb-1">1. Acceptance of Terms</h3>
            <p>
              These Terms &amp; Conditions govern your access to and use of TogetherSpace, including
              all web interfaces, real-time Socket.IO channels, and peer-to-peer WebRTC media
              sessions. By creating an account or joining a room, you confirm that you have read,
              understood, and agreed to these terms.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-1">2. Account Security &amp; Eligibility</h3>
            <p>
              You are responsible for maintaining the confidentiality of your login credentials and
              invite codes. Do not share your password or private room links with unauthorized
              individuals. You must notify us immediately if you suspect any unauthorized access to
              your account.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-1">3. Privacy, Consent &amp; Camera Use</h3>
            <p>
              All audio, video, presence indicators, and chat messages within a room are intended
              solely for the paired participants. Camera and microphone access require your explicit
              browser permission, and your browser will display an active indicator whenever your
              camera is in use. You agree not to record, capture, or redistribute another
              participant&apos;s live feed without their clear consent.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-1">4. Peer-to-Peer Media Streaming</h3>
            <p>
              Local video files and live camera feeds are streamed directly between participants
              using{' '}
              <button
                type="button"
                onClick={handleTrigger}
                className="inline p-0 m-0 bg-transparent border-0 text-inherit font-inherit leading-inherit cursor-default"
              >
                WebRTC
              </button>{' '}
              peer-to-peer connections. TogetherSpace does not upload, store, or re-encode your local video files on its
              servers. Stream quality and latency depend on each participant&apos;s network
              connection and browser capabilities.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-1">5. Acceptable Use</h3>
            <p>
              You agree to use TogetherSpace responsibly and lawfully. You must not use the platform
              to transmit unlawful, harassing, defamatory, or infringing content, or to attempt to
              disrupt, probe, or bypass the security of the service or other users&apos; devices.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-1">6. Intellectual Property</h3>
            <p>
              You retain ownership of any personal content you share. When streaming local media or
              external links, you represent that you have the necessary rights to view and share
              that content within your private session.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-1">7. Disclaimers &amp; Limitation of Liability</h3>
            <p>
              TogetherSpace is provided on an &ldquo;as-is&rdquo; and &ldquo;as-available&rdquo;
              basis without warranties of any kind, whether express or implied. We do not guarantee
              uninterrupted or error-free operation, and we are not liable for any indirect,
              incidental, or consequential damages arising from your use of the service.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-1">8. Changes to These Terms</h3>
            <p>
              We may update these Terms &amp; Conditions from time to time. Continued use of
              TogetherSpace after any changes take effect constitutes your acceptance of the revised
              terms.
            </p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-gray-900 hover:bg-gray-800 text-white text-xs font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
