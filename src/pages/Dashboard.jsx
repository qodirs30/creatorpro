import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAppStore from '../store/useAppStore';
import {
  Activity, Calendar, CalendarDays, CheckCircle, History, Wand2, Edit3,
  Target, LayoutDashboard, Trash2, Copy, ChevronDown, ChevronUp, Search,
  TrendingUp, Sparkles, ArrowUpRight, AlertTriangle
} from 'lucide-react';

const TYPE_META = {
  'mega-prompt': { label: 'Mega Prompt', icon: Wand2, color: '#8b5cf6' },
  'script': { label: 'Naskah', icon: Edit3, color: '#06b6d4' },
  'habit': { label: 'Kebiasaan', icon: Target, color: '#10b981' },
  'task': { label: 'Tugas', icon: CheckCircle, color: '#10b981' },
  'social': { label: 'Konten Sosial', icon: LayoutDashboard, color: '#f59e0b' },
};

const QUICK_ACTIONS = [
  { label: 'Neraca Keuangan', desc: 'Catat pemasukan & pengeluaran', path: '/finance', icon: TrendingUp, accent: '#10b981', bg: 'rgba(16, 185, 129, 0.14)' },
  { label: 'Card Journal', desc: 'Capture ide & chat Suki', path: '/memex', icon: Sparkles, accent: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.14)' },
  { label: 'Pelacak Habit', desc: 'Cek target harian lo', path: '/habits', icon: Target, accent: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' },
  { label: 'Penulis Naskah', desc: 'Bikin script konten viral', path: '/scripting', icon: Edit3, accent: '#06b6d4', bg: 'rgba(6, 182, 212, 0.14)' },
];

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 11) return 'Selamat Pagi';
  if (hr < 15) return 'Selamat Siang';
  if (hr < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}

function HistoryItem({ item, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const meta = TYPE_META[item.type] || { label: item.type, icon: Activity, color: 'var(--text-secondary)' };
  const Icon = meta.icon;

  const handleCopy = (e) => {
    e.stopPropagation();
    if (item.content) {
      navigator.clipboard.writeText(item.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const timeAgo = (dateStr) => {
    // eslint-disable-next-line react-hooks/purity
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'baru saja';
    if (mins < 60) return `${mins}m lalu`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}j lalu`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days}h lalu`;
    return new Date(dateStr).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="history-item-card">
      <button
        type="button"
        className="history-item-trigger"
        onClick={() => item.content && setExpanded(!expanded)}
        aria-expanded={item.content ? expanded : undefined}
        style={{ cursor: item.content ? 'pointer' : 'default' }}
      >
        <div
          className="history-item-icon"
          style={{ background: `${meta.color}1f`, color: meta.color }}
          aria-hidden="true"
        >
          <Icon size={18} />
        </div>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase',
              color: meta.color, letterSpacing: '0.05em',
            }}>
              {meta.label}
            </span>
            {item.category && (
              <span className="history-category-pill">{item.category}</span>
            )}
          </div>
          <div className="history-item-title">
            {item.title || '(tanpa judul)'}
          </div>
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', flexShrink: 0 }}>
          {timeAgo(item.date)}
        </span>
        {item.content && (
          expanded
            ? <ChevronUp size={18} color="var(--text-secondary)" aria-hidden="true" />
            : <ChevronDown size={18} color="var(--text-secondary)" aria-hidden="true" />
        )}
      </button>

      {expanded && item.content && (
        <div className="history-item-body">
          <div className="history-item-content">{item.content}</div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              onClick={handleCopy}
              className="btn btn-secondary"
              style={{ padding: '0.5rem 0.9rem', fontSize: '0.82rem', minHeight: '40px' }}
            >
              <Copy size={14} aria-hidden="true" /> {copied ? 'Tersalin!' : 'Salin'}
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
              className="btn btn-secondary"
              style={{ padding: '0.5rem 0.9rem', fontSize: '0.82rem', minHeight: '40px', color: 'var(--danger)', marginLeft: 'auto' }}
            >
              <Trash2 size={14} aria-hidden="true" /> Hapus
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { activityLog, habits, history, deleteHistory, clearHistory, firebaseUser } = useAppStore();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const now = new Date();
  const dateLabel = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const day = now.getDay() || 7;
  const startOfWeekDate = new Date(now);
  startOfWeekDate.setDate(now.getDate() - day + 1);
  startOfWeekDate.setHours(0, 0, 0, 0);
  const startOfWeek = startOfWeekDate.toISOString();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const dailyCount = activityLog.filter(log => log.date >= startOfDay).length;
  const weeklyCount = activityLog.filter(log => log.date >= startOfWeek).length;
  const monthlyCount = activityLog.filter(log => log.date >= startOfMonth).length;

  const mandatoryHabits = habits.filter(h => h.isMandatory);
  const uncompletedMandatory = mandatoryHabits.filter(h => !h.completedToday).length;

  const filteredHistory = history.filter(h => {
    if (filter !== 'all' && h.type !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (h.title || '').toLowerCase().includes(q) ||
             (h.content || '').toLowerCase().includes(q) ||
             (h.category || '').toLowerCase().includes(q);
    }
    return true;
  });

  const availableTypes = [...new Set(history.map(h => h.type))];

  const handleClearAll = () => {
    if (window.confirm('Hapus SEMUA history? Tindakan ini tidak bisa dibatalkan.')) {
      clearHistory();
    }
  };

  const firstName = (firebaseUser?.displayName || 'Creator').split(' ')[0];

  return (
    <div className="dashboard-container">
      {/* Hero Greeting Header */}
      <header className="dashboard-hero">
        <div>
          <p className="dashboard-date">{dateLabel}</p>
          <h1 className="dashboard-heading">
            {getGreeting()}, <span className="text-gradient">{firstName}</span>
          </h1>
        </div>
      </header>

      {/* Peringatan Kewajiban */}
      {uncompletedMandatory > 0 ? (
        <Link to="/habits" className="card card-danger dashboard-alert-banner">
          <div className="dashboard-alert-icon" style={{ background: 'rgba(244, 63, 94, 0.16)', color: 'var(--danger)' }}>
            <AlertTriangle size={22} aria-hidden="true" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ color: 'var(--danger)', marginBottom: '0.2rem', fontSize: '1rem' }}>
              {uncompletedMandatory} Kewajiban Belum Selesai
            </h3>
            <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.88rem' }}>
              Ketuk untuk buka Pelacak Kebiasaan dan selesaikan target wajib hari ini.
            </p>
          </div>
          <ArrowUpRight size={20} color="var(--danger)" aria-hidden="true" />
        </Link>
      ) : mandatoryHabits.length > 0 && (
        <div className="card card-success dashboard-alert-banner">
          <div className="dashboard-alert-icon" style={{ background: 'rgba(16, 185, 129, 0.16)', color: 'var(--success)' }}>
            <CheckCircle size={22} aria-hidden="true" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ color: 'var(--success)', marginBottom: '0.2rem', fontSize: '1rem' }}>
              Semua Kewajiban Selesai!
            </h3>
            <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.88rem' }}>
              Kerja bagus! Semua target wajib hari ini sudah beres.
            </p>
          </div>
        </div>
      )}

      {/* Quick Action Shortcuts */}
      <section aria-label="Aksi cepat" style={{ marginBottom: '1.75rem' }}>
        <div className="quick-actions-grid">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.path} to={action.path} className="quick-action-card">
                <div className="quick-action-icon" style={{ background: action.bg, color: action.accent }} aria-hidden="true">
                  <Icon size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="quick-action-title">{action.label}</div>
                  <div className="quick-action-desc">{action.desc}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Stat Cards (2-col on mobile, 4-col on desktop) */}
      <section aria-label="Ringkasan aktivitas" className="stats-grid-4">
        <div className="card stat-card">
          <div className="stat-icon-badge" style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8' }} aria-hidden="true">
            <Activity size={22} />
          </div>
          <div>
            <p className="stat-label">Hari Ini</p>
            <h2 className="stat-value">{dailyCount}</h2>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon-badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }} aria-hidden="true">
            <Calendar size={22} />
          </div>
          <div>
            <p className="stat-label">Minggu Ini</p>
            <h2 className="stat-value">{weeklyCount}</h2>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon-badge" style={{ background: 'rgba(217, 70, 239, 0.15)', color: '#e879f9' }} aria-hidden="true">
            <CalendarDays size={22} />
          </div>
          <div>
            <p className="stat-label">Bulan Ini</p>
            <h2 className="stat-value">{monthlyCount}</h2>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon-badge" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' }} aria-hidden="true">
            <History size={22} />
          </div>
          <div>
            <p className="stat-label">Total History</p>
            <h2 className="stat-value">{history.length}</h2>
          </div>
        </div>
      </section>

      {/* History Section */}
      <section className="card" aria-label="Jejak aktivitas">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={19} color="#a78bfa" aria-hidden="true" />
            Jejak Aktivitas
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', color: 'var(--danger)', padding: '0.45rem 0.85rem', minHeight: '40px' }}
            >
              <Trash2 size={14} aria-hidden="true" /> Hapus Semua
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-secondary)' }}>
            <History size={42} style={{ opacity: 0.3, marginBottom: '0.75rem' }} aria-hidden="true" />
            <p style={{ margin: 0 }}>Belum ada aktivitas. Mulai bikin prompt, naskah, atau jurnal dan jejaknya akan muncul di sini.</p>
          </div>
        ) : (
          <>
            <div className="history-filter-bar">
              <div style={{ flex: 1, minWidth: '180px', position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }} aria-hidden="true" />
                <input
                  type="search"
                  className="input-field"
                  placeholder="Cari history..."
                  aria-label="Cari history"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ paddingLeft: '2.5rem' }}
                />
              </div>
              <select
                className="input-field"
                aria-label="Filter tipe history"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                style={{ width: 'auto', minWidth: '148px' }}
              >
                <option value="all">Semua Tipe</option>
                {availableTypes.map(t => (
                  <option key={t} value={t}>{TYPE_META[t]?.label || t}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '560px', overflowY: 'auto' }}>
              {filteredHistory.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '1rem' }}>
                  Tidak ada history yang cocok dengan filter/pencarian.
                </p>
              ) : (
                filteredHistory.map(item => (
                  <HistoryItem key={item.id} item={item} onDelete={deleteHistory} />
                ))
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
