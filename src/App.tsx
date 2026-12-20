import React, { useState } from 'react';
import { MiaProvider, useMia } from './context/MiaContext';
import { APP_BRAND } from './constants/app';
import type { ActivityDoc, UserDoc } from './types/mia';
import { ToastContainer } from './components/ToastContainer';
import { AppHeader } from './components/AppHeader';
import { BottomNav, type MainTab } from './components/BottomNav';
import { LoginStep1 } from './pages/LoginStep1';
import { LoginStep2 } from './pages/LoginStep2';
import { CompleteProfile } from './pages/CompleteProfile';
import { HomeView } from './pages/HomeView';
import { ActivitiesView } from './pages/ActivitiesView';
import { ProposeActivityView } from './pages/ProposeActivityView';
import { TeamView } from './pages/TeamView';
import { InventoryView } from './pages/InventoryView';
import { SettingsModal } from './pages/SettingsModal';
import { MayordomiaDesktopShell } from './pages/desktop/MayordomiaDesktopShell';

function MiaAppShell() {
  const { ready, currentUser } = useMia();
  const [pendingUser, setPendingUser] = useState<UserDoc | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [isProposeOpen, setIsProposeOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityDoc | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  if (!ready) {
    return (
      <div className="h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex items-center justify-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Cargando {APP_BRAND.shortName}...
        </p>
      </div>
    );
  }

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
  } else if (isProposeOpen || editingActivity) {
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
          <MayordomiaDesktopShell onOpenSettings={() => setIsSettingsOpen(true)} />
        </div>
        <div className="lg:hidden h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col overflow-hidden relative">
          <AppHeader onOpenSettings={() => setIsSettingsOpen(true)} />
          <main className="flex-1 overflow-y-auto overscroll-contain px-page-margin pt-gutter-md pb-gutter-lg">
            {activeTab === 'home' && (
              <HomeView
                onNavigateTab={setActiveTab}
                onOpenPropose={() => {
                  setEditingActivity(null);
                  setIsProposeOpen(true);
                }}
              />
            )}
            {activeTab === 'team' && <TeamView />}
            {activeTab === 'inventory' && <InventoryView />}
            {activeTab === 'activities' && (
              <ActivitiesView
                onOpenPropose={() => {
                  setEditingActivity(null);
                  setIsProposeOpen(true);
                }}
                onEditActivity={(act) => setEditingActivity(act)}
              />
            )}
          </main>
          <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />
        </div>
      </>
    );
  } else {
    content = (
      <div className="h-[100dvh] w-full sm:max-w-md sm:mx-auto bg-light-surface flex flex-col overflow-hidden relative">
        <AppHeader onOpenSettings={() => setIsSettingsOpen(true)} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-page-margin pt-gutter-md pb-gutter-lg">
          {activeTab === 'home' && (
            <HomeView
              onNavigateTab={setActiveTab}
              onOpenPropose={() => {
                setEditingActivity(null);
                setIsProposeOpen(true);
              }}
            />
          )}
          {activeTab === 'team' && <TeamView />}
          {activeTab === 'inventory' && <InventoryView />}
          {activeTab === 'activities' && (
            <ActivitiesView
              onOpenPropose={() => {
                setEditingActivity(null);
                setIsProposeOpen(true);
              }}
              onEditActivity={(act) => setEditingActivity(act)}
            />
          )}
        </main>
        <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />
      </div>
    );
  }

  return (
    <>
      {content}
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <MiaProvider>
      <MiaAppShell />
    </MiaProvider>
  );
}
