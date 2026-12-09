import { AppShell } from "./components/AppShell";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AppProvider, useApp } from "./context/AppContext";
import { AuthScreen } from "./screens/AuthScreen";
import { ContactsScreen } from "./screens/ContactsScreen";
import { DumpScreen } from "./screens/DumpScreen";
import { LoaderScreen } from "./screens/LoaderScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { SalonScreen } from "./screens/SalonScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { StickersScreen } from "./screens/StickersScreen";

function AppRouter() {
  const { screen, user, authReady } = useApp();

  if (screen === "chargement") {
    return <LoaderScreen />;
  }

  if (!authReady) {
    return <LoaderScreen />;
  }

  if (!user || screen === "connexion") {
    return <AuthScreen />;
  }

  return (
    <AppShell>
      {screen === "salon" && <SalonScreen />}
      {screen === "contacts" && <ContactsScreen />}
      {screen === "dump" && <DumpScreen />}
      {screen === "stickers" && <StickersScreen />}
      {screen === "profil" && <ProfileScreen />}
      {screen === "parametres" && <SettingsScreen />}
    </AppShell>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
