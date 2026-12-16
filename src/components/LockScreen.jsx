import { useState } from 'react';
import useAppStore from '../store/useAppStore';
import { Lock, ShieldAlert, Delete } from 'lucide-react';

export default function LockScreen({ children }) {
  const { isLocked, setIsLocked, pin, enablePinLock } = useAppStore();
  const [inputPin, setInputPin] = useState('');
  const [error, setError] = useState(false);

  const verifyPin = (candidate) => {
    if (candidate === pin) {
      setIsLocked(false);
      setInputPin('');
      setError(false);
    } else {
      setError(true);
      setInputPin('');
      setTimeout(() => setError(false), 1800);
    }
  };

  const handleDigit = (digit) => {
    if (inputPin.length >= 4) return;
    const next = inputPin + digit;
    setInputPin(next);
    setError(false);
    if (next.length === 4) {
      setTimeout(() => verifyPin(next), 120);
    }
  };

  const handleBackspace = () => {
    setInputPin((prev) => prev.slice(0, -1));
    setError(false);
  };

  const handlePinSubmit = (e) => {
    e.preventDefault();
    verifyPin(inputPin);
  };

  if (!enablePinLock || !isLocked) {
    return children;
  }

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="lock-screen-backdrop">
      <div className="card lock-screen-card">
        <div className="lock-screen-icon" aria-hidden="true">
          <Lock size={34} color="var(--primary)" />
        </div>

        <h2 style={{ marginBottom: '0.35rem', fontSize: '1.4rem' }}>qodirsAi Terkunci</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
          Masukkan 4 digit PIN untuk mengakses ruang kerja Anda.
        </p>

        {/* PIN Dot Indicators */}
        <div className={`pin-dots ${error ? 'pin-dots-error' : ''}`} aria-live="polite">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`pin-dot ${idx < inputPin.length ? 'filled' : ''}`}
            />
          ))}
        </div>

        {error && (
          <p className="pin-error-msg" role="alert">
            <ShieldAlert size={16} aria-hidden="true" /> PIN salah, coba lagi
          </p>
        )}

        {/* Touch-friendly Numeric Keypad (56x56px buttons for iPhone & Android) */}
        <div className="pin-keypad" role="group" aria-label="Papan tombol PIN">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              className="pin-key-btn"
              onClick={() => handleDigit(d)}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            className="pin-key-btn pin-key-secondary"
            onClick={() => setInputPin('')}
            aria-label="Hapus semua"
          >
            C
          </button>
          <button
            type="button"
            className="pin-key-btn"
            onClick={() => handleDigit('0')}
          >
            0
          </button>
          <button
            type="button"
            className="pin-key-btn pin-key-secondary"
            onClick={handleBackspace}
            aria-label="Hapus satu digit"
          >
            <Delete size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Keyboard fallback input */}
        <form onSubmit={handlePinSubmit} style={{ marginTop: '1.25rem' }}>
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            className="input-field"
            placeholder="Atau ketik 4 digit PIN"
            aria-label="Masukkan 4 digit PIN"
            value={inputPin}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').slice(0, 4);
              setInputPin(val);
              if (val.length === 4) setTimeout(() => verifyPin(val), 120);
            }}
            style={{ textAlign: 'center', letterSpacing: '0.35rem' }}
          />
        </form>
      </div>
    </div>
  );
}
