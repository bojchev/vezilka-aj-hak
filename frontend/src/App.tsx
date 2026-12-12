import { Navbar } from './components/Navbar';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './context/AppContext';
import { CommunicationPage } from './pages/CommunicationPage';
import { EmergencyPage } from './pages/EmergencyPage';
import { HomePage } from './pages/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { TrainingPage } from './pages/TrainingPage';

function MainShell() {
  const { currentRoute } = useApp();

  const renderPage = () => {
    switch (currentRoute) {
      case 'home':
        return <HomePage />;
      case 'profile':
        return <ProfilePage />;
      case 'training':
        return <TrainingPage />;
      case 'communicate':
        return <CommunicationPage />;
      case 'emergency':
        return <EmergencyPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen pb-28 lg:pb-8">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">{renderPage()}</main>
      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

export default App;
