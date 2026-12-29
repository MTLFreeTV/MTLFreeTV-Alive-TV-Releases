import React, { useEffect, useState } from 'react';
import { Lock, Unlock, ShieldCheck, X, Delete, AlertCircle } from 'lucide-react';

export type PinModalMode = 'unlock' | 'setup' | 'change' | 'remove';

interface ParentalPinModalProps {
  isOpen: boolean;
  mode: PinModalMode;
  currentPin: string | null;
  title?: string;
  subtitle?: string;
  onSuccess: (newPin?: string | null) => void;
  onCancel: () => void;
}

export const ParentalPinModal: React.FC<ParentalPinModalProps> = ({
  isOpen,
  mode,
  currentPin,
  title,
  subtitle,
  onSuccess,
  onCancel,
}) => {
  const [step, setStep] = useState<'verify' | 'enter_new' | 'confirm_new'>('verify');
  const [digits, setDigits] = useState('');
  const [pendingNewPin, setPendingNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDigits('');
    setPendingNewPin('');
    setError(null);
    if (mode === 'setup') {
      setStep('enter_new');
    } else {
      setStep('verify');
    }
  }, [isOpen, mode]);

  const handleCompleteFourDigits = (code: string) => {
    setError(null);

    if (step === 'verify') {
      if (code !== currentPin) {
        setError('Incorrect PIN. Please try again.');
        setDigits('');
        return;
      }
      if (mode === 'unlock') {
        onSuccess(currentPin);
      } else if (mode === 'remove') {
        onSuccess(null);
      } else if (mode === 'change') {
        setDigits('');
        setStep('enter_new');
      }
      return;
    }

    if (step === 'enter_new') {
      setPendingNewPin(code);
      setDigits('');
      setStep('confirm_new');
      return;
    }

    if (step === 'confirm_new') {
      if (code !== pendingNewPin) {
        setError('PINs did not match. Enter your new 4-digit PIN again.');
        setPendingNewPin('');
        setDigits('');
        setStep('enter_new');
        return;
      }
      onSuccess(code);
    }
  };

  const handleDigitPress = (d: string) => {
    setError(null);
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) {
      setTimeout(() => handleCompleteFourDigits(next), 120);
    }
  };

  const handleBackspace = () => {
    setError(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!isOpen) return null;

  const heading =
    title ||
    (step === 'verify'
      ? mode === 'remove'
        ? 'Enter Current PIN to Remove Lock'
        : mode === 'change'
        ? 'Enter Current Parental PIN'
        : 'Enter Parental PIN'
      : step === 'enter_new'
      ? 'Create 4-Digit Parental PIN'
      : 'Confirm New 4-Digit PIN');

  const description =
    subtitle ||
    (step === 'verify'
      ? 'Enter your 4-digit living-room PIN using the keypad or remote.'
      : step === 'enter_new'
      ? 'Choose a 4-digit PIN to lock restricted categories on this device.'
      : 'Re-enter the same 4 digits to confirm.');

  const padKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={heading}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
              {mode === 'unlock' ? (
                <Unlock className="w-5 h-5" />
              ) : mode === 'setup' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{heading}</h3>
              <p className="text-[11px] text-zinc-400 leading-snug">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            aria-label="Cancel PIN entry"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PIN Dots + Error */}
        <div className="px-6 pt-6 pb-4 space-y-4">
          <div className="flex items-center justify-center gap-4">
            {[0, 1, 2, 3].map((i) => {
              const filled = i < digits.length;
              return (
                <div
                  key={i}
                  className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center transition-all ${
                    filled
                      ? 'border-emerald-500 bg-emerald-500/15'
                      : 'border-zinc-700 bg-zinc-950/80'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full transition-transform ${
                      filled ? 'bg-emerald-400 scale-100' : 'bg-zinc-700 scale-75'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs flex items-center justify-center gap-2 text-center">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Large Remote & Touch Friendly Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {padKeys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleDigitPress(key)}
                className="min-h-[56px] rounded-xl bg-zinc-800/90 hover:bg-zinc-700 active:bg-emerald-600 text-white text-xl font-bold font-mono border border-zinc-700/70 transition-colors"
              >
                {key}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setDigits('');
                setError(null);
              }}
              className="min-h-[56px] rounded-xl bg-zinc-950 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold border border-zinc-800 transition-colors"
            >
              Clear
            </button>

            <button
              type="button"
              onClick={() => handleDigitPress('0')}
              className="min-h-[56px] rounded-xl bg-zinc-800/90 hover:bg-zinc-700 active:bg-emerald-600 text-white text-xl font-bold font-mono border border-zinc-700/70 transition-colors"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              className="min-h-[56px] rounded-xl bg-zinc-950 hover:bg-zinc-800 text-zinc-300 flex items-center justify-center border border-zinc-800 transition-colors"
              aria-label="Delete digit"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
