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

function MiaAppShell() {
  const { ready, currentUser } = useMia();
  const [pendingUser, setPendingUser] = useState<UserDoc | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [isProposeOpen, setIsProposeOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityDoc | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  if (!ready) {
    return (
      <div className="min-h-screen max-w-[390px] mx-auto bg-light-surface flex items-center justify-center">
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
  } else {
    content = (
      <div className="min-h-screen max-w-[390px] mx-auto bg-light-surface flex flex-col relative">
        <AppHeader onOpenSettings={() => setIsSettingsOpen(true)} />
        <main className="flex-1 px-page-margin pt-gutter-md pb-28">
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
