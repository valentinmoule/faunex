import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import "./i18n";
import { registerAppSW } from "./lib/registerSW";
import { setupNativeStatusBar } from "./lib/nativeUI";
import { setupAuthDeepLinks } from "./lib/authDeepLinks";
import { setupStaleBuildRecovery } from "./lib/appRecovery";
import { purgeLocalIdentificationCache } from "./lib/identificationCache";
import { preloadEntryRoute } from "./lib/routePreload";

setupStaleBuildRecovery();
preloadEntryRoute(window.location.pathname);
// Libère les anciennes photos mises en cache avant toute sauvegarde de session.
purgeLocalIdentificationCache();

const root = document.getElementById("root");
if (!root) throw new Error("App root missing");
createRoot(root).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

registerAppSW();
setupNativeStatusBar();
setupAuthDeepLinks();


