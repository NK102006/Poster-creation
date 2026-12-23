import { appPath, currentAppPath } from './lib/appPath';
import { useEffect, useState } from 'react';
import MedicalAtmosphere from './components/MedicalAtmosphere.jsx';
import { ShellNavContext } from './components/StudioShell.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DoctorHubPage from './pages/DoctorHubPage.jsx';
import DoctorDetailsPage from './pages/DoctorDetailsPage.jsx';
import DoctorManagePage from './pages/DoctorManagePage.jsx';
import AdminPortal from './pages/AdminPortal.jsx';
import SuperAdminPortal from './pages/SuperAdminPortal.jsx';
import UserPanel from './pages/UserPanel.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { clearAuth, readAuth, writeAuth } from './lib/authSession.js';
import { useScrollToTop } from './lib/useScrollToTop.js';

const VIEW_STATE_KEY = 'app_view_state';
const STAFF_VIEWS = new Set(['admin', 'superadmin', 'userpanel']);
const ALLOWED_VIEWS = new Set(['hub', 'new', 'posters', 'existing', 'manage', ...STAFF_VIEWS]);

function readSavedViewState() {
  try {
    return JSON.parse(sessionStorage.getItem(VIEW_STATE_KEY) || 'null');
  } catch (err) {
    return null;
  }
}

function writeSavedViewState(view, doctorId) {
  try {
    if (view === 'login' || STAFF_VIEWS.has(view)) return;
    sessionStorage.setItem(
      VIEW_STATE_KEY,
      JSON.stringify({ view, doctorId: doctorId || null })
    );
  } catch (err) { }
}

function clearSavedViewState() {
  try {
    sessionStorage.removeItem(VIEW_STATE_KEY);
  } catch (err) { }
}

function isAdminPath() {
  return currentAppPath() === '/admin';
}

function isSuperAdminPath() {
  return currentAppPath() === '/superadmin' || currentAppPath() === '/super-admin';
}

function isUserPanelPath() {
  return currentAppPath() === '/userpanel';
}

function isUnknownPath() {
  const p = currentAppPath();
  return p !== '/' && p !== '/login' && !isAdminPath() && !isSuperAdminPath() && !isUserPanelPath();
}

function staffViewFromPath() {
  if (isSuperAdminPath()) return 'superadmin';
  if (isUserPanelPath()) return 'userpanel';
  if (isAdminPath()) return 'admin';
  return null;
}

function setAppView(view, { doctorId, replace = false } = {}) {
  const nextUrl = new URL(window.location.href);
  if (view === 'admin') {
    nextUrl.pathname = appPath('/admin');
    nextUrl.search = '';
  } else if (view === 'superadmin') {
    nextUrl.pathname = appPath('/superadmin');
    nextUrl.search = '';
  } else if (view === 'userpanel') {
    nextUrl.pathname = appPath('/userpanel');
    nextUrl.search = '';
  } else if (view === 'notfound') {
    // leave the url alone
  } else {
    nextUrl.pathname = appPath('/');
    if (view === 'login') {
      nextUrl.searchParams.delete('view');
    } else {
      nextUrl.searchParams.set('view', view);
    }
    if (doctorId) nextUrl.searchParams.set('doctorId', doctorId);
    else nextUrl.searchParams.delete('doctorId');
  }

  const state = { view, doctorId: doctorId || null };
  if (replace) window.history.replaceState(state, '', nextUrl);
  else window.history.pushState(state, '', nextUrl);
}

/** App state is the source of truth — never adopt a manually edited URL. */
function resolveAuthenticatedView() {
  const staffView = staffViewFromPath();
  if (staffView) {
    return { view: staffView, doctorId: null };
  }

  if (isUnknownPath()) {
    return { view: 'notfound', doctorId: null };
  }

  const saved = readSavedViewState();
  let view = saved?.view;
  let doctorId = saved?.doctorId || null;

  if (!ALLOWED_VIEWS.has(view) || STAFF_VIEWS.has(view)) {
    view = 'hub';
    doctorId = null;
  }

  if (view === 'manage' && !doctorId) {
    view = 'existing';
    doctorId = null;
  }

  writeSavedViewState(view, doctorId);
  setAppView(view, { doctorId, replace: true });
  return { view, doctorId };
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const stored = readAuth('portal');
    return stored?.role === 'user' ? stored : null;
  });

  const initialAuthView = currentUser ? resolveAuthenticatedView() : null;

  const [view, setView] = useState(() => {
    if (isUnknownPath()) return 'notfound';
    return staffViewFromPath() || initialAuthView?.view || 'login';
  });
  const [doctorId, setDoctorId] = useState(() => initialAuthView?.doctorId || null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [showMissingFields, setShowMissingFields] = useState(false);
  // Where "Back" on the edit page goes: the poster page or the doctor list.
  const [manageReturn, setManageReturn] = useState('existing');
  const [loginKey, setLoginKey] = useState(0);
  // Every page (and every doctor's poster page) opens at the top.
  // On the posters page a doctor switch only swaps the details, so the scroll position stays.
  useScrollToTop(view, view === 'posters' ? null : doctorId);

  const restoreAppState = (historyState) => {
    const stored = readAuth('portal');
    if (!stored || stored.role !== 'user') {
      setCurrentUser(null);
      setView(isUnknownPath() ? 'notfound' : staffViewFromPath() || 'login');
      setDoctorId(null);
      return;
    }
    setCurrentUser(stored);

    const staffView = staffViewFromPath();
    if (staffView) {
      setView(staffView);
      setDoctorId(null);
      return;
    }

    const candidate =
      historyState?.view && ALLOWED_VIEWS.has(historyState.view)
        ? historyState
        : readSavedViewState();

    let nextView = candidate?.view;
    let nextDoctorId = candidate?.doctorId || null;

    if (!ALLOWED_VIEWS.has(nextView) || STAFF_VIEWS.has(nextView)) {
      nextView = 'hub';
      nextDoctorId = null;
    }
    if (nextView === 'manage' && !nextDoctorId) {
      nextView = 'existing';
      nextDoctorId = null;
    }

    setView(nextView);
    setDoctorId(nextDoctorId);
    writeSavedViewState(nextView, nextDoctorId);
    setAppView(nextView, { doctorId: nextDoctorId, replace: true });
  };

  useEffect(() => {
    const onPopState = (event) => {
      restoreAppState(event.state);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (nextView, options = {}) => {
    const nextDoctorId =
      options.doctorId !== undefined ? options.doctorId : doctorId;
    setView(nextView);
    if (options.doctorId !== undefined) setDoctorId(options.doctorId);
    if (options.doctor !== undefined) setSelectedDoctor(options.doctor);
    writeSavedViewState(nextView, nextDoctorId);
    setAppView(nextView, { doctorId: options.doctorId });
  };

  const goToHub = () => {
    setSelectedDoctor(null);
    navigate('hub', { doctorId: null, doctor: null });
  };

  const goToNewDoctor = () => {
    setSelectedDoctor(null);
    navigate('new', { doctorId: null, doctor: null });
  };

  const editExistingDoctor = (doc, { showMissing = false, returnTo = 'existing' } = {}) => {
    setShowMissingFields(showMissing);
    setManageReturn(returnTo);
    setSelectedDoctor(doc);
    navigate('manage', { doctorId: doc.id, doctor: doc });
  };

  // Existing doctors open the poster page; with no doctor given, its dropdown starts empty.
  const openExistingDoctor = (doc = null) => {
    setSelectedDoctor(doc);
    navigate('posters', { doctorId: doc?.id || null, doctor: doc });
  };

  const handleLoginSuccess = (payload) => {
    const user = payload?.user || payload?.auth || payload;
    setCurrentUser(writeAuth(user, 'portal'));
    goToHub();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setSelectedDoctor(null);
    setDoctorId(null);
    clearSavedViewState();
    clearAuth('portal');
    setLoginKey((k) => k + 1);
    navigate('login');
  };

  let screen = null;

  if (view === 'notfound') {
    screen = <NotFoundPage onHome={() => { window.location.href = appPath('/'); }} />;
  } else if (view === 'admin') {
    screen = <AdminPortal />;
  } else if (view === 'superadmin') {
    screen = <SuperAdminPortal />;
  } else if (view === 'userpanel') {
    screen = <UserPanel />;
  } else if (!currentUser) {
    screen = <LoginPage key={loginKey} onLoginSuccess={handleLoginSuccess} />;
  } else if (view === 'hub') {
    screen = (
      <DoctorHubPage
        user={currentUser}
        onLogout={handleLogout}
        onBrandClick={goToHub}
        onAddNew={goToNewDoctor}
        onAccessExisting={() => openExistingDoctor()}
      />
    );
  } else if (view === 'existing') {
    screen = (
      <UserPanel
        user={currentUser}
        onLogout={handleLogout}
        onBrandClick={goToHub}
        onBack={goToHub}
        onAddNew={goToNewDoctor}
        onSelectDoctor={openExistingDoctor}
        onEditDoctor={(doc) => editExistingDoctor(doc)}
      />
    );
  } else if (view === 'manage' && doctorId) {
    screen = (
      <DoctorManagePage
        user={currentUser}
        doctorId={doctorId}
        showMissingFields={showMissingFields}
        onLogout={handleLogout}
        onBrandClick={goToHub}
        onBack={() =>
          manageReturn === 'posters'
            ? openExistingDoctor(selectedDoctor?.id === doctorId ? selectedDoctor : { id: doctorId })
            : navigate('existing')
        }
        onStartNew={goToNewDoctor}
        onContinue={(doc) => openExistingDoctor(doc?.id ? doc : { id: doctorId })}
      />
    );
  } else if (view === 'posters') {
    screen = (
      <DoctorDetailsPage
        // One instance for the whole page: switching doctor keeps theme, filters and an open popup.
        key="posters"
        user={currentUser}
        onLogout={handleLogout}
        onBrandClick={goToHub}
        onStartNew={goToNewDoctor}
        onBack={goToHub}
        existingDoctor={selectedDoctor?.id === doctorId ? selectedDoctor : null}
        doctorId={doctorId}
        pickDoctor
        onPickDoctor={openExistingDoctor}
        onEditDoctor={(doc, { showMissing = false } = {}) =>
          editExistingDoctor(doc, { showMissing, returnTo: 'posters' })
        }
      />
    );
  } else if (view === 'new') {
    screen = (
      <DoctorDetailsPage
        user={currentUser}
        onLogout={handleLogout}
        onBrandClick={goToHub}
        onStartNew={goToNewDoctor}
        onBack={goToHub}
        existingDoctor={selectedDoctor}
        doctorId={doctorId}
      />
    );
  } else {
    screen = (
      <DoctorHubPage
        user={currentUser}
        onLogout={handleLogout}
        onAddNew={goToNewDoctor}
        onAccessExisting={() => navigate('existing')}
      />
    );
  }

  const shellNav = currentUser
    ? { onDoctorList: () => navigate('existing'), activeView: view }
    : null;

  return (
    <ShellNavContext.Provider value={shellNav}>
      <MedicalAtmosphere />
      {screen}
    </ShellNavContext.Provider>
  );
}
