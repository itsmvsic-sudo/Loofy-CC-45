import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';

const TELEGRAM_URL = 'https://t.me/+7LuolzxLwjQwMGU5';

export function TelegramJoinPrompt({ userId }: { userId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const maybeLaterRef = useRef<HTMLButtonElement>(null);
  const dismissalKey = `loofy:telegram-prompt-dismissed:${userId}`;

  const dismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(dismissalKey, 'true');
    } catch {
      // Dismiss for this render even if browser storage is unavailable.
    }
    setIsOpen(false);
  }, [dismissalKey]);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = window.sessionStorage.getItem(dismissalKey) === 'true';
    } catch {
      // Show the prompt if browser storage is unavailable.
    }

    if (dismissed) return;

    const timer = window.setTimeout(() => setIsOpen(true), 650);
    return () => window.clearTimeout(timer);
  }, [dismissalKey]);

  useEffect(() => {
    if (!isOpen) return;

    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    maybeLaterRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        dismiss();
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href]',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [dismiss, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="telegram-prompt-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <style>{`
        .telegram-prompt-backdrop {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: grid;
          place-items: center;
          background: rgba(0, 0, 0, .66);
          padding: 20px;
          backdrop-filter: blur(2px);
          animation: telegram-backdrop-in .18s ease-out both;
        }
        @keyframes telegram-backdrop-in { from { opacity: 0; } to { opacity: 1; } }
        .telegram-join-dialog {
          width: min(448px, 100%);
          border: 1px solid #2b2e30;
          border-radius: 10px;
          background: #090a0b;
          padding: 21px 24px 22px;
          color: #f0f1ee;
          box-shadow: 0 24px 70px rgba(0, 0, 0, .45);
        }
        .telegram-join-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
        }
        .telegram-join-title {
          display: flex;
          min-width: 0;
          align-items: center;
          gap: 10px;
          margin: 0;
          color: inherit;
          font-size: 17px;
          font-weight: 700;
          letter-spacing: -.02em;
        }
        .telegram-join-title svg { flex: 0 0 auto; }
        .telegram-join-close {
          display: grid;
          width: 30px;
          height: 30px;
          flex: 0 0 auto;
          place-items: center;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: #a0a3a2;
          cursor: pointer;
        }
        .telegram-join-close:hover { background: #1d1f20; color: #fff; }
        .telegram-join-copy {
          margin: 5px 0 15px;
          color: #a7aaa8;
          font-size: 14px;
          line-height: 1.5;
        }
        .telegram-join-actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
        }
        .telegram-join-later,
        .telegram-join-link {
          display: inline-flex;
          min-height: 36px;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border-radius: 8px;
          padding: 0 15px;
          font: inherit;
          font-size: 13px;
          font-weight: 650;
          text-decoration: none;
          cursor: pointer;
          transition: background-color .15s ease, border-color .15s ease;
        }
        .telegram-join-later {
          border: 1px solid #393c3e;
          background: #191a1b;
          color: #e6e7e5;
        }
        .telegram-join-later:hover { border-color: #505456; background: #222425; }
        .telegram-join-link {
          border: 1px solid #e5e6e4;
          background: #e9eae8;
          color: #202222;
        }
        .telegram-join-link:hover { background: #fff; }
        .account-light .telegram-join-dialog {
          border-color: #d6dcd8;
          background: #fbfcfa;
          color: #252b28;
          box-shadow: 0 24px 70px rgba(30, 38, 33, .22);
        }
        .account-light .telegram-join-copy { color: #58635d; }
        .account-light .telegram-join-close { color: #626d67; }
        .account-light .telegram-join-close:hover { background: #eef2ef; color: #202622; }
        .account-light .telegram-join-later {
          border-color: #d4dad6;
          background: #f3f5f3;
          color: #323a35;
        }
        .account-light .telegram-join-later:hover { background: #e9eeea; }
        .account-light .telegram-join-link {
          border-color: #272c29;
          background: #272c29;
          color: #fff;
        }
        .account-light .telegram-join-link:hover { background: #3b433e; }
        @media (max-width: 420px) {
          .telegram-join-dialog { padding: 18px; }
          .telegram-join-actions { gap: 6px; }
          .telegram-join-later, .telegram-join-link { padding: 0 11px; font-size: 12px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .telegram-prompt-backdrop { animation: none; }
          .telegram-join-later, .telegram-join-link { transition: none; }
        }
      `}</style>
      <div
        ref={dialogRef}
        className="telegram-join-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="telegram-join-title"
        aria-describedby="telegram-join-copy"
      >
        <div className="telegram-join-header">
          <h2 className="telegram-join-title" id="telegram-join-title">
            <Send size={19} aria-hidden="true" />
            Join our Telegram
          </h2>
          <button
            type="button"
            className="telegram-join-close"
            aria-label="Close Telegram invitation"
            onClick={dismiss}
            data-testid="button-close-telegram-prompt"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="telegram-join-copy" id="telegram-join-copy">
          Stay updated with announcements and support. Join our Telegram group to get the latest news.
        </p>
        <div className="telegram-join-actions">
          <button
            ref={maybeLaterRef}
            type="button"
            className="telegram-join-later"
            onClick={dismiss}
            data-testid="button-later-telegram-prompt"
          >
            Maybe later
          </button>
          <a
            className="telegram-join-link"
            href={TELEGRAM_URL}
            target="_blank"
            rel="noreferrer"
            onClick={dismiss}
            data-testid="link-join-telegram-prompt"
          >
            <Send size={16} aria-hidden="true" />
            Join Telegram
          </a>
        </div>
      </div>
    </div>
  );
}
