import { useState, useEffect } from 'react';
import useAppStore from '../store/useAppStore';
import { CheckCircle2, Circle, AlertTriangle, Target, BellRing, Flame, Trash2, Plus } from 'lucide-react';

export default function HabitTracker() {
  const { habits, addHabit, updateHabit, deleteHabit, logActivity, removeActivityLog } = useAppStore();
  const [newHabit, setNewHabit] = useState('');
  const [isMandatory, setIsMandatory] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(() => 
    (typeof window !== 'undefined' && 'Notification' in window) ? Notification.permission : 'default'
  );

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then((perm) => {
        setNotificationPermission(perm);
      });
    }
  }, []);

  // Fitur Spam Notifikasi untuk Kewajiban yang belum selesai
  useEffect(() => {
    if (notificationPermission !== 'granted') return;

    const intervalId = setInterval(() => {
      const uncompletedMandatory = habits.filter(h => h.isMandatory && !h.completedToday);
      
      if (uncompletedMandatory.length > 0) {
        new Notification("⚠️ JANGAN MALAS!", {
          body: `Anda masih memiliki ${uncompletedMandatory.length} kewajiban yang belum diselesaikan! Segera lakukan sekarang!`,
          icon: '/vite.svg', // Ikon bawaan Vite
          vibrate: [200, 100, 200, 100, 200],
          requireInteraction: true
        });
      }
    }, 60000 * 5); // Spam setiap 5 menit jika ada kewajiban belum selesai

    return () => clearInterval(intervalId);
  }, [habits, notificationPermission]);

  const handleAddHabit = (e) => {
    e.preventDefault();
    if (!newHabit.trim()) return;
    
    addHabit({
      id: Date.now().toString(),
      title: newHabit,
      isMandatory: isMandatory,
      completedToday: false,
      streak: 0,
      lastCompleted: null
    });
    setNewHabit('');
    setIsMandatory(false);
  };

  const toggleHabit = (id, currentStatus, currentStreak, title) => {
    const isNowCompleted = !currentStatus;
    const newStreak = isNowCompleted ? currentStreak + 1 : Math.max(0, currentStreak - 1);
    
    updateHabit(id, { 
      completedToday: isNowCompleted,
      streak: newStreak,
      lastCompleted: isNowCompleted ? new Date().toISOString() : null
    });

    if (isNowCompleted) {
      logActivity({ id, type: 'habit', title });
    } else {
      removeActivityLog(id, 'habit');
    }
  };

  const mandatoryHabits = habits.filter(h => h.isMandatory);
  const normalHabits = habits.filter(h => !h.isMandatory);
  const totalCount = habits.length;
  const completedCount = habits.filter(h => h.completedToday).length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto' }}>
      <header style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', marginBottom: '0.35rem' }}>Pelacak Kebiasaan & Kewajiban</h1>
        <p style={{ margin: 0, fontSize: '0.9rem' }}>Bangun konsistensi harian dengan streak dan pengingat prioritas.</p>
      </header>

      {totalCount > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>Progres Hari Ini</span>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary)', fontVariantNumeric: 'tabular-nums' }}>
              {completedCount}/{totalCount} ({progressPct}%)
            </span>
          </div>
          <div style={{ height: '8px', background: 'rgba(255,255,255,0.08)', borderRadius: '99px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${progressPct}%`,
              background: progressPct === 100 ? 'var(--success)' : 'linear-gradient(90deg, var(--primary), var(--accent))',
              borderRadius: '99px',
              transition: 'width 0.3s ease',
            }} />
          </div>
        </div>
      )}

      {notificationPermission !== 'granted' && (
        <div className="card card-warning" style={{ marginBottom: '1.5rem', padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
            <BellRing size={22} color="var(--warning)" style={{ flexShrink: 0 }} aria-hidden="true" />
            <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.88rem' }}>
              Izinkan notifikasi browser untuk mengaktifkan pengingat otomatis kewajiban wajib.
            </p>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <form onSubmit={handleAddHabit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Tambah kebiasaan baru (mis: Baca 10 halaman)..."
              aria-label="Nama kebiasaan baru"
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              style={{ flex: '1 1 220px' }}
            />
            <button type="submit" className="btn btn-primary" style={{ minHeight: '46px', padding: '0 1.4rem' }}>
              <Plus size={18} aria-hidden="true" /> Tambah
            </button>
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.88rem', cursor: 'pointer', minHeight: '36px', color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              checked={isMandatory}
              onChange={(e) => setIsMandatory(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: 'var(--danger)' }}
            />
            <span>Tandai sebagai <strong style={{ color: 'var(--text-primary)' }}>Kewajiban Wajib</strong> (pengingat prioritas)</span>
          </label>
        </form>
      </div>

      <div className="card card-danger" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.1rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
          <AlertTriangle size={19} aria-hidden="true" />
          Kewajiban Wajib ({mandatoryHabits.length})
        </h2>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Target harian yang wajib diselesaikan setiap hari.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {mandatoryHabits.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '1rem 0', fontSize: '0.88rem' }}>Belum ada kewajiban wajib.</p>
          ) : (
            mandatoryHabits.map(habit => (
              <HabitItem key={habit.id} habit={habit} onToggle={toggleHabit} onDelete={deleteHabit} />
            ))
          )}
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <Target size={19} color="var(--primary)" aria-hidden="true" />
          Kebiasaan Tambahan ({normalHabits.length})
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {normalHabits.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '1rem 0', fontSize: '0.88rem' }}>Belum ada kebiasaan tambahan.</p>
          ) : (
            normalHabits.map(habit => (
              <HabitItem key={habit.id} habit={habit} onToggle={toggleHabit} onDelete={deleteHabit} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function HabitItem({ habit, onToggle, onDelete }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        padding: '0.65rem 0.75rem',
        border: '1px solid var(--border-color)',
        borderRadius: '14px',
        backgroundColor: habit.completedToday ? 'rgba(99, 102, 241, 0.12)' : 'rgba(10, 13, 24, 0.75)',
        transition: 'background-color 0.2s ease, opacity 0.2s ease',
        opacity: habit.completedToday ? 0.78 : 1,
      }}
    >
      <button
        type="button"
        onClick={() => onToggle(habit.id, habit.completedToday, habit.streak, habit.title)}
        aria-pressed={habit.completedToday}
        style={{
          flex: 1,
          minHeight: '44px',
          minWidth: 0,
          background: 'transparent',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          textAlign: 'left',
          padding: '0.25rem',
        }}
      >
        {habit.completedToday ? (
          <CheckCircle2 size={24} color="var(--primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
        ) : (
          <Circle size={24} color={habit.isMandatory ? 'var(--danger)' : 'var(--text-secondary)'} style={{ flexShrink: 0 }} aria-hidden="true" />
        )}
        <span style={{
          fontSize: '0.95rem',
          fontWeight: 500,
          textDecoration: habit.completedToday ? 'line-through' : 'none',
          color: habit.completedToday ? 'var(--text-secondary)' : 'var(--text-primary)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {habit.title}
        </span>
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          fontSize: '0.8rem',
          padding: '0.3rem 0.65rem',
          backgroundColor: habit.streak > 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(255, 255, 255, 0.06)',
          color: habit.streak > 0 ? '#fbbf24' : 'var(--text-secondary)',
          border: `1px solid ${habit.streak > 0 ? 'rgba(245, 158, 11, 0.3)' : 'var(--border-color)'}`,
          borderRadius: '99px',
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
        }}>
          <Flame size={14} aria-hidden="true" /> {habit.streak}
        </span>
        <button
          type="button"
          onClick={() => onDelete(habit.id)}
          aria-label={`Hapus kebiasaan ${habit.title}`}
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            color: 'var(--danger)',
            background: 'rgba(244, 63, 94, 0.08)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
