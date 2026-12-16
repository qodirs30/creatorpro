import { useState, useEffect, useMemo } from 'react';
import { Play, Square, Timer, RotateCcw, CheckCircle2, Circle, Bell, Plus } from 'lucide-react';
import useAppStore from '../store/useAppStore';

const POMODORO_PRESETS = [
  { id: 'focus', label: 'Fokus 25m', seconds: 25 * 60 },
  { id: 'short', label: 'Istirahat 5m', seconds: 5 * 60 },
  { id: 'long', label: 'Panjang 15m', seconds: 15 * 60 },
];

export default function DailyPlanner() {
  const { 
    memexCards, 
    addMemexCard, 
    updateMemexCard, 
    logActivity, 
    removeActivityLog 
  } = useAppStore();

  const [newTask, setNewTask] = useState('');
  const [presetId, setPresetId] = useState('focus');

  // Pomodoro State
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      setTimeLeft(time => {
        if (time <= 1) {
          setIsActive(false);
          setTimeout(() => alert('Sesi Pomodoro selesai! Istirahatlah 5 menit.'), 0);
          return 0;
        }
        return time - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive]);

  const selectPreset = (preset) => {
    setIsActive(false);
    setPresetId(preset.id);
    setTimeLeft(preset.seconds);
  };

  const toggleTimer = () => setIsActive(!isActive);
  const resetTimer = () => {
    const activePreset = POMODORO_PRESETS.find((p) => p.id === presetId) || POMODORO_PRESETS[0];
    setIsActive(false);
    setTimeLeft(activePreset.seconds);
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Mendapatkan tanggal hari ini format YYYY-MM-DD local time
  const todayStr = useMemo(() => {
    return new Date().toLocaleDateString('en-CA');
  }, []);

  // Filter tugas hari ini dari memexCards
  const todayTasks = useMemo(() => {
    return (memexCards || []).filter(c => 
      c.type === 'task' && 
      (c.data?.dueDate === todayStr || (!c.data?.dueDate && new Date(c.createdAt).toDateString() === new Date().toDateString()))
    );
  }, [memexCards, todayStr]);

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    
    // Tambahkan tugas ke memexCards (Database tersinkronisasi)
    addMemexCard({
      type: 'task',
      title: newTask.substring(0, 25), // Gunakan potongan teks sebagai judul
      tags: ['daily-planner'],
      data: {
        todo: newTask,
        dueDate: todayStr,
        completed: false
      }
    });

    setNewTask('');
  };

  const toggleTask = (id, currentDone, text) => {
    const isNowDone = !currentDone;
    const card = memexCards.find(c => c.id === id);
    if (!card) return;

    // Update status completed di memexCards
    updateMemexCard(id, {
      data: {
        ...card.data,
        completed: isNowDone
      }
    });

    // Catat/hapus log aktivitas harian
    if (isNowDone) {
      logActivity({ id, type: 'task', title: text });
    } else {
      removeActivityLog(id, 'task');
    }
  };

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto' }}>
      <header style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', marginBottom: '0.35rem' }}>Jadwal Harian & Fokus</h1>
        <p style={{ margin: 0, fontSize: '0.9rem' }}>Kombinasikan sesi fokus Pomodoro dengan daftar prioritas hari ini.</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: '1.25rem' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1.75rem 1.25rem' }}>
          <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '1.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            {POMODORO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p)}
                style={{
                  padding: '0.45rem 0.85rem',
                  minHeight: '38px',
                  borderRadius: '99px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  background: presetId === p.id ? 'var(--primary-light)' : 'rgba(255,255,255,0.04)',
                  color: presetId === p.id ? '#a5b4fc' : 'var(--text-secondary)',
                  border: `1px solid ${presetId === p.id ? 'var(--primary)' : 'var(--border-color)'}`,
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <Timer size={38} color="var(--primary)" style={{ marginBottom: '0.75rem' }} aria-hidden="true" />
          <h2 style={{ fontSize: 'clamp(2.75rem, 8vw, 3.5rem)', fontWeight: 800, marginBottom: '1.5rem', fontFamily: "'Geist Mono', monospace", fontVariantNumeric: 'tabular-nums' }}>
            {formatTime(timeLeft)}
          </h2>

          <div style={{ display: 'flex', gap: '0.75rem', width: '100%', maxWidth: '280px' }}>
            <button type="button" className="btn btn-primary" onClick={toggleTimer} style={{ flex: 1, minHeight: '48px' }}>
              {isActive ? <><Square size={17} aria-hidden="true" /> Jeda</> : <><Play size={17} aria-hidden="true" /> Mulai</>}
            </button>
            <button type="button" className="btn btn-secondary" onClick={resetTimer} aria-label="Reset timer" style={{ minHeight: '48px', padding: '0 1rem' }}>
              <RotateCcw size={17} aria-hidden="true" />
            </button>
          </div>
          <p style={{ marginTop: '1.25rem', color: 'var(--text-secondary)', fontSize: '0.84rem', textAlign: 'center' }}>
            Fokus penuh tanpa distraksi.
          </p>
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Prioritas Hari Ini ({todayTasks.length})</h2>

          <form onSubmit={handleAddTask} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Apa yang harus diselesaikan?"
              aria-label="Tambah tugas hari ini"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" aria-label="Tambah tugas" style={{ minHeight: '46px', padding: '0 1rem', flexShrink: 0 }}>
              <Plus size={18} aria-hidden="true" />
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '360px', overflowY: 'auto' }}>
            {todayTasks.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '1.5rem 0', fontSize: '0.88rem' }}>Jadwal hari ini masih kosong.</p>
            ) : (
              todayTasks.map(task => {
                const isCompleted = !!task.data?.completed;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleTask(task.id, isCompleted, task.data?.todo || task.title)}
                    aria-pressed={isCompleted}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.75rem 0.9rem',
                      minHeight: '52px',
                      backgroundColor: isCompleted ? 'rgba(99, 102, 241, 0.1)' : 'rgba(10, 13, 24, 0.75)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '12px',
                      opacity: isCompleted ? 0.68 : 1,
                      textAlign: 'left',
                    }}
                  >
                    {isCompleted ? (
                      <CheckCircle2 size={22} color="var(--primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
                    ) : (
                      <Circle size={22} color="var(--text-secondary)" style={{ flexShrink: 0 }} aria-hidden="true" />
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                      <span style={{ textDecoration: isCompleted ? 'line-through' : 'none', fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.92rem' }}>
                        {task.data?.todo || task.title}
                      </span>
                      {task.data?.dueTime && (
                        <span style={{ fontSize: '0.76rem', color: 'var(--danger)', marginTop: '3px', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Bell size={12} aria-hidden="true" /> Pengingat: pukul {task.data.dueTime}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
