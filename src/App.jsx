import { useState, useEffect, useRef, lazy, Suspense, Component } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home, Calendar, Edit3, Settings, LogOut, LayoutDashboard, Target, Wand2,
  Menu, X, Hash, Sparkles, Code, Video, Mail, Lock, User, Eye, EyeOff,
  AlertCircle, CheckCircle, TrendingUp, Grid
} from 'lucide-react';
import useAppStore from './store/useAppStore';
import './index.css';

import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  loginWithGoogle,
  registerWithEmail,
  loginWithEmail,
  sendPasswordReset,
  uploadBackupToDatabase,
  downloadBackupFromDatabase,
  logoutFirebase
} from './utils/firebase';

// Seamless migration from procreator-storage-v2 to qodirsai-storage-v1
if (!localStorage.getItem('qodirsai-storage-v1') && localStorage.getItem('procreator-storage-v2')) {
  localStorage.setItem('qodirsai-storage-v1', localStorage.getItem('procreator-storage-v2'));
}

// Always-needed shell components
import LockScreen from './components/LockScreen';
import FloatingSuki from './components/FloatingSuki';

// Route-level code splitting for fast mobile (iPhone & Android) & desktop TTI
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ContentScripting = lazy(() => import('./pages/ContentScripting'));
const DailyPlanner = lazy(() => import('./pages/DailyPlanner'));
const AppSettings = lazy(() => import('./pages/Settings'));
const SocialPlanner = lazy(() => import('./pages/SocialPlanner'));
const HabitTracker = lazy(() => import('./pages/HabitTracker'));
const MegaPrompt = lazy(() => import('./pages/MegaPrompt'));
const ClickCounter = lazy(() => import('./pages/ClickCounter'));
const NeracaKeuangan = lazy(() => import('./pages/NeracaKeuangan'));
const MemexJournal = lazy(() => import('./pages/MemexJournal'));
const VibeCoder = lazy(() => import('./pages/VibeCoder'));
const MegaCreator = lazy(() => import('./pages/MegaCreator'));

const NAV_GROUPS = [
  {
    title: 'Utama',
    items: [
      { name: 'Beranda', path: '/', icon: Home },
      { name: 'Neraca Keuangan', path: '/finance', icon: TrendingUp },
      { name: 'Card Cloud Journal', path: '/memex', icon: Sparkles },
    ],
  },
  {
    title: 'Produktivitas',
    items: [
      { name: 'Pelacak Kebiasaan', path: '/habits', icon: Target },
      { name: 'Jadwal Harian', path: '/planner', icon: Calendar },
      { name: 'Click Counter', path: '/counter', icon: Hash },
    ],
  },
  {
    title: 'Creator Studio',
    items: [
      { name: 'Penulis Naskah', path: '/scripting', icon: Edit3 },
      { name: 'Mega Creator Studio', path: '/mega-creator', icon: Video },
      { name: 'Perencana Konten', path: '/social', icon: LayoutDashboard },
      { name: 'Mega Prompt', path: '/mega-prompt', icon: Wand2 },
      { name: 'Vibe Coding Hub', path: '/vibe-generator', icon: Code },
    ],
  },
  {
    title: 'Sistem',
    items: [
      { name: 'Pengaturan', path: '/settings', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const MOBILE_BOTTOM_TABS = [
  { name: 'Beranda', path: '/', icon: Home },
  { name: 'Neraca', path: '/finance', icon: TrendingUp },
  { name: 'Jurnal', path: '/memex', icon: Sparkles },
  { name: 'Habit', path: '/habits', icon: Target },
];

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Terjadi kesalahan tidak terduga.' };
  }

  componentDidCatch(error, info) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-screen">
          <div className="card" style={{ maxWidth: '460px', width: '100%', textAlign: 'center' }}>
            <AlertCircle size={40} color="var(--danger)" style={{ margin: '0 auto 1rem' }} aria-hidden="true" />
            <h2 style={{ marginBottom: '0.5rem' }}>Ups, Ada Kendala Tampilan</h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>{this.state.errorMessage}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
              style={{ width: '100%' }}
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <div className="page-loader-spinner" />
      <span>Memuat halaman...</span>
    </div>
  );
}

function Sidebar({ isOpen, onClose }) {
  const location = useLocation();
  const { setIsLocked, enablePinLock, firebaseUser } = useAppStore();

  const handleLogoutClick = async () => {
    if (window.confirm('Apakah Anda yakin ingin keluar dari akun?')) {
      try {
        await logoutFirebase();
      } catch (err) {
        console.error('Gagal keluar:', err);
      }
    }
  };

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-label="Navigasi utama">
      <div className="sidebar-header">
        <Link to="/" className="sidebar-logo-wrapper" onClick={onClose}>
          <img src="/logo.svg" alt="qodirsAi" className="sidebar-logo-img" />
          <div>
            <h2 className="sidebar-logo-title">
              qodirs<span className="sidebar-logo-accent">Ai</span>
            </h2>
            <span className="sidebar-logo-sub">Studio v3.1</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="sidebar-close-btn"
          aria-label="Tutup menu"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <nav className="sidebar-nav">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="sidebar-nav-group">
            <div className="sidebar-group-label">{group.title}</div>
            {group.items.map((item) => {
              const isActive = location.pathname === item.path;
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  aria-current={isActive ? 'page' : undefined}
                  className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="sidebar-nav-icon" aria-hidden="true">
                    <Icon size={19} />
                  </span>
                  <span className="sidebar-nav-label">{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        {firebaseUser && (
          <div className="sidebar-user-chip">
            <div className="sidebar-user-avatar" aria-hidden="true">
              {(firebaseUser.displayName || firebaseUser.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{firebaseUser.displayName || 'Creator'}</div>
              <div className="sidebar-user-email">{firebaseUser.email}</div>
            </div>
          </div>
        )}
        <div className="sidebar-footer-actions">
          {enablePinLock && (
            <button
              type="button"
              className="btn btn-secondary sidebar-action-btn"
              onClick={() => {
                onClose();
                setIsLocked(true);
              }}
            >
              <Lock size={16} aria-hidden="true" />
              <span>Kunci</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary sidebar-action-btn sidebar-logout-btn"
            onClick={handleLogoutClick}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

function buildSyncPayload(state) {
  return {
    financialEntries: state.financialEntries || [],
    financialBudgets: state.financialBudgets || {},
    financialGoals: state.financialGoals || [],
    recurringBills: state.recurringBills || [],
    debts: state.debts || [],
    wallets: state.wallets || [],
    memexCards: state.memexCards || [],
    habits: state.habits || [],
    scripts: state.scripts || [],
    socialPosts: state.socialPosts || [],
    counters: state.counters || [],
    activityLog: state.activityLog || [],
    history: state.history || [],
    sukiKnowledge: state.sukiKnowledge || { content: '', updatedAt: new Date(0).toISOString() },
    memexChats: state.memexChats || [],
    geminiKey: state.geminiKey || '',
    groqKey: state.groqKey || '',
    openAiKey: state.openAiKey || '',
    klingAccessKey: state.klingAccessKey || '',
    klingSecretKey: state.klingSecretKey || '',
    aiProvider: state.aiProvider || 'qodirsai',
    aiModel: state.aiModel || 'gemini-2.5-flash',
    enablePinLock: state.enablePinLock ?? false,
    pin: state.pin || '1234',
  };
}

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { firebaseUser, memexCards, updateMemexCard } = useAppStore();
  const lastStateRef = useRef();
  const lastPathnameRef = useRef(location.pathname);

  const currentNav = ALL_NAV_ITEMS.find((item) => item.path === location.pathname);
  const currentTitle = currentNav ? currentNav.name : 'qodirsAi Studio';

  // Handle SPA path redirection from 404
  useEffect(() => {
    const redirectPath = sessionStorage.getItem('redirect_path');
    if (redirectPath) {
      sessionStorage.removeItem('redirect_path');
      navigate(redirectPath, { replace: true });
    }
  }, [navigate]);

  // Register Service Worker for PWA & Push Notifications
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .catch(err => console.error('Service Worker registration failed:', err));
    }
  }, []);

  // Real-time task alarm/reminder scheduler
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const todayStr = now.toLocaleDateString('en-CA');
      const hour = String(now.getHours()).padStart(2, '0');
      const minute = String(now.getMinutes()).padStart(2, '0');
      const currentTimeStr = `${hour}:${minute}`;

      (memexCards || []).forEach(card => {
        if (
          card.type === 'task' &&
          !card.data?.completed &&
          !card.data?.notified &&
          (card.data?.dueDate === todayStr || (!card.data?.dueDate && new Date(card.createdAt).toDateString() === now.toDateString())) &&
          card.data?.dueTime === currentTimeStr
        ) {
          updateMemexCard(card.id, {
            data: { ...card.data, notified: true }
          });

          const title = `Reminder: ${card.title || 'Tugas'}`;
          const options = {
            body: card.data?.todo || 'Saatnya menyelesaikan tugas Anda!',
            icon: '/logo.svg',
            badge: '/favicon.svg',
            tag: card.id,
            requireInteraction: true
          };

          if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.ready.then(registration => {
              registration.showNotification(title, options);
            });
          } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(title, options);
          }
        }
      });
    };

    const intervalId = setInterval(checkReminders, 15000);
    return () => clearInterval(intervalId);
  }, [memexCards, updateMemexCard]);

  // Close sidebar on route change
  useEffect(() => {
    if (location.pathname !== lastPathnameRef.current) {
      lastPathnameRef.current = location.pathname;
      setSidebarOpen(false);
    }
  }, [location.pathname]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  // Auto-save Zustand data to Firebase Realtime Database
  useEffect(() => {
    if (!firebaseUser) return;

    lastStateRef.current = buildSyncPayload(useAppStore.getState());

    const keysToCheck = [
      'financialEntries', 'financialBudgets', 'financialGoals', 'recurringBills', 'debts', 'wallets',
      'memexCards', 'habits', 'scripts', 'socialPosts', 'counters', 'activityLog', 'history', 'sukiKnowledge', 'memexChats'
    ];

    let timeoutId;
    const unsubscribe = useAppStore.subscribe((state) => {
      const hasChanged = keysToCheck.some(key => state[key] !== lastStateRef.current[key]);

      if (hasChanged) {
        lastStateRef.current = buildSyncPayload(state);
        clearTimeout(timeoutId);
        timeoutId = setTimeout(async () => {
          try {
            await uploadBackupToDatabase(firebaseUser.uid, lastStateRef.current);
          } catch (err) {
            console.error('Firebase auto-sync error:', err);
          }
        }, 2500);
      }
    });

    return () => {
      unsubscribe();
      clearTimeout(timeoutId);
    };
  }, [firebaseUser]);

  const isMoreActive = !MOBILE_BOTTOM_TABS.some((t) => t.path === location.pathname);

  return (
    <div className="app-container">
      {/* Mobile & Tablet Top App Bar */}
      <header className="mobile-topbar">
        <button
          type="button"
          className="mobile-topbar-btn"
          onClick={() => setSidebarOpen(true)}
          aria-label="Buka menu navigasi"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <div className="mobile-topbar-title">
          <img src="/logo.svg" alt="" className="mobile-topbar-logo" aria-hidden="true" />
          <span>{currentTitle}</span>
        </div>
        <Link
          to="/settings"
          className="mobile-topbar-btn"
          aria-label="Pengaturan"
        >
          <Settings size={20} aria-hidden="true" />
        </Link>
      </header>

      {/* Overlay backdrop for mobile drawer */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="main-content" id="main-content">
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/finance" element={<NeracaKeuangan />} />
              <Route path="/memex" element={<MemexJournal />} />
              <Route path="/habits" element={<HabitTracker />} />
              <Route path="/mega-prompt" element={<MegaPrompt />} />
              <Route path="/counter" element={<ClickCounter />} />
              <Route path="/scripting" element={<ContentScripting />} />
              <Route path="/social" element={<SocialPlanner />} />
              <Route path="/planner" element={<DailyPlanner />} />
              <Route path="/vibe-generator" element={<VibeCoder />} />
              <Route path="/mega-creator" element={<MegaCreator />} />
              <Route path="/settings" element={<AppSettings />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* Mobile Bottom Navigation Bar (iPhone & Android Thumb-Zone) */}
      <nav className="mobile-bottom-nav" aria-label="Navigasi cepat mobile">
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const isActive = location.pathname === tab.path;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              aria-current={isActive ? 'page' : undefined}
              className={`mobile-bottom-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={21} aria-hidden="true" />
              <span>{tab.name}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className={`mobile-bottom-item ${isMoreActive ? 'active' : ''}`}
          aria-label="Buka semua fitur"
        >
          <Grid size={21} aria-hidden="true" />
          <span>Lainnya</span>
        </button>
      </nav>

      {/* Global Suki Floating Chat Bubble */}
      <FloatingSuki />
    </div>
  );
}

// Helper to merge data by ID with timestamp conflict resolution
const mergeData = (local, cloud) => {
  if (!cloud) return local;

  const mergeArray = (localArr, cloudArr, key = 'id') => {
    const lArr = Array.isArray(localArr) ? localArr : [];
    const cArr = Array.isArray(cloudArr) ? cloudArr : [];
    const map = new Map();
    cArr.forEach(item => {
      if (item && item[key]) map.set(item[key], item);
    });
    lArr.forEach(item => {
      if (item && item[key]) {
        const cloudItem = map.get(item[key]);
        if (!cloudItem) {
          map.set(item[key], item);
        } else {
          const localTime = new Date(item.updatedAt || item.createdAt || item.date || 0).getTime();
          const cloudTime = new Date(cloudItem.updatedAt || cloudItem.createdAt || cloudItem.date || 0).getTime();
          if (localTime > cloudTime) {
            map.set(item[key], item);
          }
        }
      }
    });
    return Array.from(map.values());
  };

  let mergedSukiKnowledge = local?.sukiKnowledge || { content: '', updatedAt: new Date(0).toISOString() };
  if (cloud?.sukiKnowledge) {
    const localTime = new Date(mergedSukiKnowledge.updatedAt || 0).getTime();
    const cloudTime = new Date(cloud.sukiKnowledge.updatedAt || 0).getTime();
    if (cloudTime > localTime) {
      mergedSukiKnowledge = cloud.sukiKnowledge;
    }
  }

  const mergeVal = (localVal, cloudVal, defaultVal) => {
    if (cloudVal !== undefined && cloudVal !== null && cloudVal !== '') return cloudVal;
    return localVal !== undefined && localVal !== null && localVal !== '' ? localVal : defaultVal;
  };

  return {
    financialEntries: mergeArray(local?.financialEntries, cloud?.financialEntries),
    financialBudgets: { ...(local?.financialBudgets || {}), ...(cloud?.financialBudgets || {}) },
    financialGoals: mergeArray(local?.financialGoals, cloud?.financialGoals),
    recurringBills: mergeArray(local?.recurringBills, cloud?.recurringBills),
    debts: mergeArray(local?.debts, cloud?.debts),
    wallets: mergeArray(local?.wallets, cloud?.wallets),
    memexCards: mergeArray(local?.memexCards, cloud?.memexCards),
    habits: mergeArray(local?.habits, cloud?.habits),
    scripts: mergeArray(local?.scripts, cloud?.scripts),
    socialPosts: mergeArray(local?.socialPosts, cloud?.socialPosts),
    counters: mergeArray(local?.counters, cloud?.counters),
    activityLog: mergeArray(local?.activityLog, cloud?.activityLog),
    history: mergeArray(local?.history, cloud?.history),
    sukiKnowledge: mergedSukiKnowledge,
    memexChats: mergeArray(local?.memexChats, cloud?.memexChats).sort((a, b) => {
      return new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime();
    }),
    geminiKey: mergeVal(local?.geminiKey, cloud?.geminiKey, ''),
    groqKey: mergeVal(local?.groqKey, cloud?.groqKey, ''),
    openAiKey: mergeVal(local?.openAiKey, cloud?.openAiKey, ''),
    klingAccessKey: mergeVal(local?.klingAccessKey, cloud?.klingAccessKey, ''),
    klingSecretKey: mergeVal(local?.klingSecretKey, cloud?.klingSecretKey, ''),
    aiProvider: mergeVal(local?.aiProvider, cloud?.aiProvider, 'qodirsai'),
    aiModel: mergeVal(local?.aiModel, cloud?.aiModel, 'gemini-2.5-flash'),
    enablePinLock: cloud?.enablePinLock !== undefined ? cloud.enablePinLock : (local?.enablePinLock ?? false),
    pin: mergeVal(local?.pin, cloud?.pin, '1234'),
  };
};

function AuthGate({ children }) {
  const {
    firebaseUser,
    setFirebaseUser,
    setIsAuthActive,
    restoreBackup
  } = useAppStore();

  const [authMode, setAuthMode] = useState('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [initLoading, setInitLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setFirebaseUser({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          photoURL: user.photoURL || 'https://www.gravatar.com/avatar?d=mp'
        });
        setIsAuthActive(true);

        setSyncing(true);
        try {
          const localData = buildSyncPayload(useAppStore.getState());
          const cloudData = await downloadBackupFromDatabase(user.uid);
          if (cloudData) {
            const merged = mergeData(localData, cloudData);
            restoreBackup(merged);
            await uploadBackupToDatabase(user.uid, merged);
          } else {
            await uploadBackupToDatabase(user.uid, localData);
          }
        } catch (syncErr) {
          console.error('Gagal sinkronisasi data Firebase:', syncErr);
        } finally {
          setSyncing(false);
        }
      } else {
        setFirebaseUser(null);
        setIsAuthActive(false);
      }
      setInitLoading(false);
    });
    return () => unsubscribe();
  }, [restoreBackup, setFirebaseUser, setIsAuthActive]);

  useEffect(() => {
    let focusTimeoutId;
    const handleFocusSync = async () => {
      if (!firebaseUser) return;
      try {
        const cloudData = await downloadBackupFromDatabase(firebaseUser.uid);
        if (cloudData) {
          const localData = buildSyncPayload(useAppStore.getState());
          const merged = mergeData(localData, cloudData);
          restoreBackup(merged);
          await uploadBackupToDatabase(firebaseUser.uid, merged);
        }
      } catch (err) {
        console.error('Focus background sync error:', err);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        clearTimeout(focusTimeoutId);
        focusTimeoutId = setTimeout(handleFocusSync, 1000);
      }
    };

    const onWindowFocus = () => {
      clearTimeout(focusTimeoutId);
      focusTimeoutId = setTimeout(handleFocusSync, 1000);
    };

    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearTimeout(focusTimeoutId);
    };
  }, [firebaseUser, restoreBackup]);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      await loginWithGoogle();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal masuk menggunakan Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await loginWithEmail(loginEmail, loginPassword);
    } catch (err) {
      console.error(err);
      let friendlyMessage = err.message;
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        friendlyMessage = 'Email atau Kata Sandi salah.';
      }
      setErrorMsg(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      if (!registerName.trim()) {
        throw new Error('Nama Lengkap wajib diisi.');
      }
      await registerWithEmail(registerEmail, registerPassword, registerName);
    } catch (err) {
      console.error(err);
      let friendlyMessage = err.message;
      if (err.code === 'auth/email-already-in-use') {
        friendlyMessage = 'Email ini sudah terdaftar.';
      } else if (err.code === 'auth/weak-password') {
        friendlyMessage = 'Kata Sandi minimal 6 karakter.';
      }
      setErrorMsg(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      if (!forgotEmail.trim()) {
        throw new Error('Alamat Email wajib diisi.');
      }
      await sendPasswordReset(forgotEmail);
      setSuccessMsg('Email instruksi reset kata sandi telah dikirim!');
      setForgotEmail('');
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal mengirim email reset kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  if (initLoading || syncing) {
    return (
      <div className="welcome-gate-backdrop">
        <div className="auth-card-wrapper" style={{ padding: 0 }}>
          <div className="auth-logo-header" style={{ marginBottom: 0 }}>
            <img src="/logo.svg" alt="qodirsAi Logo" className="auth-logo-image" />
            <p style={{ color: '#cbd5e1', fontWeight: 600, fontSize: '1.05rem', marginTop: '1rem' }}>
              {initLoading ? 'Memuat Ruang Kerja...' : 'Menyelaraskan data cloud...'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="welcome-gate-backdrop">
        <div className="auth-bg-blob auth-bg-blob-1" aria-hidden="true" />
        <div className="auth-bg-blob auth-bg-blob-2" aria-hidden="true" />

        <div className="auth-card-wrapper">
          <div className="auth-glass-card">
            <div className="auth-logo-header">
              <img src="/logo.svg" alt="qodirsAi Logo" className="auth-logo-image" />
              <div className="auth-logo-text">
                qodirsAi <span className="auth-logo-version">v3.1</span>
              </div>
            </div>

            <h1 className="auth-title">
              {authMode === 'login' ? 'Masuk ke qodirsAi' : authMode === 'register' ? 'Buat Akun qodirsAi' : 'Reset Kata Sandi'}
            </h1>
            <p className="auth-description">
              {authMode === 'login' ? 'Kelola Jurnal, Neraca Keuangan, Habit, dan Studio Konten di semua perangkat.' :
               authMode === 'register' ? 'Daftar sekarang untuk sinkronisasi cloud instan iPhone, Android, dan Desktop.' :
               'Masukkan email Anda untuk menerima tautan pemulihan kata sandi.'}
            </p>

            {errorMsg && (
              <div className="auth-alert auth-alert-error" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="auth-alert auth-alert-success" role="status">
                <CheckCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            {authMode !== 'forgot' && (
              <div className="auth-tabs-container" role="tablist">
                <div
                  className="auth-tab-active-pill"
                  style={{ transform: `translateX(${authMode === 'register' ? '100%' : '0%'})` }}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  onClick={() => { setAuthMode('login'); setErrorMsg(''); setSuccessMsg(''); }}
                  className={`auth-tab-btn ${authMode === 'login' ? 'active' : ''}`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  onClick={() => { setAuthMode('register'); setErrorMsg(''); setSuccessMsg(''); }}
                  className={`auth-tab-btn ${authMode === 'register' ? 'active' : ''}`}
                >
                  Daftar
                </button>
              </div>
            )}

            <div style={{ width: '100%', marginTop: '0.25rem' }}>
              {authMode === 'login' && (
                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ textAlign: 'left' }}>
                    <label htmlFor="login-email" className="auth-field-label">Alamat Email</label>
                    <div className="auth-input-wrapper">
                      <input
                        id="login-email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        className="auth-input-field"
                        placeholder="nama@domain.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        required
                      />
                      <Mail size={18} className="auth-input-icon" aria-hidden="true" />
                    </div>
                  </div>

                  <div style={{ textAlign: 'left' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <label htmlFor="login-password" className="auth-field-label" style={{ marginBottom: 0 }}>Kata Sandi</label>
                      <button
                        type="button"
                        onClick={() => { setAuthMode('forgot'); setErrorMsg(''); setSuccessMsg(''); }}
                        className="auth-link-btn"
                      >
                        Lupa sandi?
                      </button>
                    </div>
                    <div className="auth-input-wrapper">
                      <input
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        name="password"
                        autoComplete="current-password"
                        className="auth-input-field"
                        placeholder="••••••••"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                      />
                      <Lock size={18} className="auth-input-icon" aria-hidden="true" />
                      <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        aria-label={showLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      >
                        {showLoginPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" className="auth-btn-primary" disabled={loading}>
                    {loading ? 'Memproses...' : 'Masuk Sekarang'}
                  </button>
                </form>
              )}

              {authMode === 'register' && (
                <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ textAlign: 'left' }}>
                    <label htmlFor="register-name" className="auth-field-label">Nama Lengkap</label>
                    <div className="auth-input-wrapper">
                      <input
                        id="register-name"
                        type="text"
                        name="name"
                        autoComplete="name"
                        className="auth-input-field"
                        placeholder="Masukkan nama lengkap Anda"
                        value={registerName}
                        onChange={(e) => setRegisterName(e.target.value)}
                        required
                      />
                      <User size={18} className="auth-input-icon" aria-hidden="true" />
                    </div>
                  </div>

                  <div style={{ textAlign: 'left' }}>
                    <label htmlFor="register-email" className="auth-field-label">Alamat Email</label>
                    <div className="auth-input-wrapper">
                      <input
                        id="register-email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        className="auth-input-field"
                        placeholder="nama@domain.com"
                        value={registerEmail}
                        onChange={(e) => setRegisterEmail(e.target.value)}
                        required
                      />
                      <Mail size={18} className="auth-input-icon" aria-hidden="true" />
                    </div>
                  </div>

                  <div style={{ textAlign: 'left' }}>
                    <label htmlFor="register-password" className="auth-field-label">Kata Sandi</label>
                    <div className="auth-input-wrapper">
                      <input
                        id="register-password"
                        type={showRegisterPassword ? 'text' : 'password'}
                        name="password"
                        autoComplete="new-password"
                        className="auth-input-field"
                        placeholder="Minimal 6 karakter"
                        value={registerPassword}
                        onChange={(e) => setRegisterPassword(e.target.value)}
                        required
                      />
                      <Lock size={18} className="auth-input-icon" aria-hidden="true" />
                      <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                        aria-label={showRegisterPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      >
                        {showRegisterPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" className="auth-btn-primary" disabled={loading}>
                    {loading ? 'Memproses...' : 'Buat Akun'}
                  </button>
                </form>
              )}

              {authMode === 'forgot' && (
                <form onSubmit={handleForgot} style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ textAlign: 'left' }}>
                    <label htmlFor="forgot-email" className="auth-field-label">Alamat Email</label>
                    <div className="auth-input-wrapper">
                      <input
                        id="forgot-email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        className="auth-input-field"
                        placeholder="nama@domain.com"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        required
                      />
                      <Mail size={18} className="auth-input-icon" aria-hidden="true" />
                    </div>
                  </div>

                  <button type="submit" className="auth-btn-primary" disabled={loading}>
                    {loading ? 'Memproses...' : 'Kirim Link Reset'}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setAuthMode('login'); setErrorMsg(''); setSuccessMsg(''); }}
                    className="auth-link-btn"
                    style={{ marginTop: '1.25rem', alignSelf: 'center', fontSize: '0.9rem' }}
                  >
                    Kembali ke Halaman Masuk
                  </button>
                </form>
              )}
            </div>

            {authMode !== 'forgot' && (
              <>
                <div className="auth-divider">
                  <div />
                  <span>ATAU MASUK DENGAN</span>
                  <div />
                </div>

                <button
                  type="button"
                  className="auth-btn-google"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  <span>Google Account</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return children;
}

function App() {
  return (
    <LockScreen>
      <BrowserRouter>
        <AuthGate>
          <AppLayout />
        </AuthGate>
      </BrowserRouter>
    </LockScreen>
  );
}

export default App;
