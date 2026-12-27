import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { MiaProvider, useMia } from './context/MiaContext';
import { ToastProvider } from './context/ToastContext';
import { APP_BRAND } from './constants/app';
import type { ActivityDoc, UserDoc } from './types/mia';
import {
  buildDepartmentNotifications,
  loadSeenNotificationIds,
  saveSeenNotificationIds,
  type MiaNotification,
} from './utils/notifications';
import { ToastContainer } from './components/ToastContainer';
import { AppHeader } from './components/AppHeader';
import { BottomNav, type MainTab } from './components/BottomNav';
import { NotificationsModal } from './components/NotificationsModal';
import { LoginStep1 } from './pages/LoginStep1';
import { LoginStep2 } from './pages/LoginStep2';
import { CompleteProfile } from './pages/CompleteProfile';
import { HomeView } from './pages/HomeView';
import { AnnualPlanView } from './pages/AnnualPlanView';
import { ActivitiesView } from './pages/ActivitiesView';
import { ProposeActivityView } from './pages/ProposeActivityView';
import { TeamView } from './pages/TeamView';
import { InventoryView } from './pages/InventoryView';
import { SettingsModal } from './pages/SettingsModal';
const MayordomiaDesktopShell = lazy(() =>
  import('./pages/desktop/MayordomiaDesktopShell').then((m) => ({
    default: m.MayordomiaDesktopShell,
  }))
);

function MiaAppShell() {
  const {
    ready,
    currentUser,
    currentDepartment,
    isElderAdvisor,
    advisedDepartments,
    setSelectedDepartmentId,
    activities,
    teamMembers,
    acquisitions,
  } = useMia();
  const [pendingUser, setPendingUser] = useState<UserDoc | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [isProposeOpen, setIsProposeOpen] = useState(false);
  const [isAnnualPlanOpen, setIsAnnualPlanOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityDoc | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [seenNotifIds, setSeenNotifIds] = useState<Set<string>>(() => new Set());
  const [focusTarget, setFocusTarget] = useState<{ tab: MainTab; id: string; nonce: number } | null>(null);

  useEffect(() => {
    setIsAnnualPlanOpen(false);
    if (currentUser?.username) {
      setSeenNotifIds(loadSeenNotificationIds(currentUser.username));
    } else {
      setSeenNotifIds(new Set());
    }
  }, [currentUser?.username]);

  const notifications = useMemo(
    () =>
      currentDepartment
        ? buildDepartmentNotifications(currentDepartment._id, activities, teamMembers, acquisitions)
        : [],
    [currentDepartment, activities, teamMembers, acquisitions]
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !seenNotifIds.has(n.id)),
    [notifications, seenNotifIds]
  );

  const markAllNotificationsRead = () => {
    if (!currentUser?.username) return;
    const next = new Set(seenNotifIds);
    for (const n of notifications) {
      next.add(n.id);
    }
    setSeenNotifIds(next);
    saveSeenNotificationIds(currentUser.username, next);
  };

  const handleSelectNotification = (n: MiaNotification) => {
    if (currentUser?.username) {
      const next = new Set(seenNotifIds);
      next.add(n.id);
      setSeenNotifIds(next);
      saveSeenNotificationIds(currentUser.username, next);
    }
    setIsNotificationsOpen(false);
    setFocusTarget({ tab: n.targetTab, id: n.targetId, nonce: Date.now() });
    setActiveTab(n.targetTab);
  };

  if (!ready) {
    return (
      <div className="h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex items-center justify-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Cargando {APP_BRAND.shortName}...
        </p>
      </div>
    );
  }

  const renderMobileShell = (wrapperClassName: string) => {
    if (isAnnualPlanOpen) {
      return (
        <div className={wrapperClassName}>
          <AnnualPlanView onClose={() => setIsAnnualPlanOpen(false)} />
        </div>
      );
    }

    return (
      <div className={wrapperClassName}>
        <AppHeader
          onOpenSettings={() => setIsSettingsOpen(true)}
          unreadCount={unreadNotifications.length}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
        />
        {isElderAdvisor && (
          <div className="shrink-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-2 flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-outline uppercase tracking-wide">
              Consejería · Mis ministerios ({advisedDepartments.length})
            </span>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {advisedDepartments.map((dept) => {
                const active = dept._id === currentDepartment?._id;
                return (
                  <button
                    key={dept._id}
                    type="button"
                    onClick={() => setSelectedDepartmentId(dept._id)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-full font-label text-label-sm border whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    {dept.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-page-margin pt-gutter-md pb-gutter-lg">
          {activeTab === 'home' && (
            <HomeView
              onNavigateTab={setActiveTab}
              onOpenPropose={() => {
                setEditingActivity(null);
                setIsProposeOpen(true);
              }}
              onOpenAnnualPlan={() => setIsAnnualPlanOpen(true)}
              unreadNotifications={unreadNotifications}
              onOpenNotifications={() => setIsNotificationsOpen(true)}
              onDismissNotifications={markAllNotificationsRead}
              onSelectNotification={handleSelectNotification}
            />
          )}
        {activeTab === 'team' && (
          <TeamView
            focusMemberId={focusTarget?.tab === 'team' ? focusTarget.id : null}
            focusNonce={focusTarget?.nonce}
          />
        )}
        {activeTab === 'inventory' && (
          <InventoryView
            focusAcquisitionId={focusTarget?.tab === 'inventory' ? focusTarget.id : null}
            focusNonce={focusTarget?.nonce}
          />
        )}
        {activeTab === 'activities' && (
          <ActivitiesView
            onOpenPropose={() => {
              setEditingActivity(null);
              setIsProposeOpen(true);
            }}
            onEditActivity={(act) => setEditingActivity(act)}
            focusActivityId={focusTarget?.tab === 'activities' ? focusTarget.id : null}
            focusNonce={focusTarget?.nonce}
          />
        )}
      </main>
        <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />
      </div>
    );
  };

  let content: React.ReactNode;

  if (!currentUser) {
    content = pendingUser ? (
      <LoginStep2 user={pendingUser} onBack={() => setPendingUser(null)} />
    ) : (
      <LoginStep1
        onUserFound={(u) => setPendingUser(u)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
    );
  } else if (!currentUser.profileCompleted) {
    content = <CompleteProfile />;
  } else if (!isElderAdvisor && (isProposeOpen || editingActivity)) {
    content = (
      <ProposeActivityView
        activityToEdit={editingActivity}
        onClose={() => {
          setIsProposeOpen(false);
          setEditingActivity(null);
        }}
      />
    );
  } else if (currentUser.role === 'mayordomia') {
    content = (
      <>
        <div className="hidden lg:flex h-[100dvh] w-full">
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-body-md">
                Cargando panel...
              </div>
            }
          >
            <MayordomiaDesktopShell onOpenSettings={() => setIsSettingsOpen(true)} />
          </Suspense>
        </div>
        {renderMobileShell(
          'lg:hidden h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col overflow-hidden relative'
        )}
      </>
    );
  } else {
    content = renderMobileShell(
      'h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col overflow-hidden relative'
    );
  }

  return (
    <>
      {content}
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        seenIds={seenNotifIds}
        onSelectNotification={handleSelectNotification}
        onMarkAllRead={markAllNotificationsRead}
      />
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <MiaProvider>
        <MiaAppShell />
      </MiaProvider>
    </ToastProvider>
  );
}
