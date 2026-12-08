import React, { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import ShareSheet from "@/components/share/ShareSheet";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import LevelUpCelebration from "./components/LevelUpCelebration";
import LoadingScreen from "./components/LoadingScreen";
import BottomNav from "./components/BottomNav";
import ScrollToTop from "./components/ScrollToTop";
import { PushPermissionPrompt } from "./components/PushPermissionPrompt";
import { isFirstLogin, markFirstLoginDone } from "./lib/firstLogin";
import PageTransition from "./components/PageTransition";
import { SHOW_MARKETING_PAGES } from "./lib/platform";
import { useSyncAccountLocale } from "./hooks/useAppLocale";
import { ProfileDrawerProvider } from "./components/ProfileDrawer";
import AppErrorBoundary from "./components/AppErrorBoundary";
import { lazyWithRetry } from "./lib/lazyWithRetry";
import EclatsActivity from './components/EclatsActivity';
import NavigationSkeleton from './components/NavigationSkeleton';
import { useHeaderSync } from './hooks/useHeaderData';
import { loadTab } from './lib/routePreload';


// Lazy-loaded routes for smaller initial bundle

const CapturePage = lazyWithRetry(() => loadTab("/capture"));
const EclatsPage = lazyWithRetry(() => import('./pages/EclatsPage'));
const LearningPage = lazyWithRetry(() => loadTab("/apprendre"));
const ChallengesPage = lazyWithRetry(() => loadTab('/defis'));
const FieldJournalPage = lazyWithRetry(() => import('./pages/FieldJournalPage'));
const AdminLearningPage = lazyWithRetry(() => import('./pages/AdminLearningPage'));
const ExplorersPage = lazyWithRetry(() => loadTab("/explorers"));
const AuthPage = lazyWithRetry(() => import("./pages/AuthPage"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));
const FriendCollectionPage = lazyWithRetry(() => import("./pages/FriendCollectionPage"));
const BestiairePage = lazyWithRetry(() => loadTab("/home"));
const NotificationsPage = lazyWithRetry(() => loadTab("/notifications"));
const ModerationPage = lazyWithRetry(() => import("./pages/ModerationPage"));
const AdminCollectionsPage = lazyWithRetry(() => import("./pages/AdminCollectionsPage"));
const AdventCalendarPage = lazyWithRetry(() => import("./pages/AdventCalendarPage"));
const LegalPage = lazyWithRetry(() => import("./pages/LegalPage"));
const ShareProfilePage = lazyWithRetry(() => import("./pages/ShareProfilePage"));
const SettingsPage = lazyWithRetry(() => loadTab("/settings"));
const ResetPasswordPage = lazyWithRetry(() => import("./pages/ResetPasswordPage"));
const NativeAuthCallbackPage = lazyWithRetry(() => import("./pages/NativeAuthCallbackPage"));
const NativeAuthBridgePage = lazyWithRetry(() => import("./pages/NativeAuthBridgePage"));
const PremiumPage = lazyWithRetry(() => import("./pages/PremiumPage"));
const FamilyPage = lazyWithRetry(() => import("./pages/FamilyPage"));
const FamilyInvitePage = lazyWithRetry(() => import("./pages/FamilyInvitePage"));
const PricingPage = lazyWithRetry(() => import("./pages/PricingPage"));
const RefundPolicyPage = lazyWithRetry(() => import("./pages/RefundPolicyPage"));
const CaptureRulesPage = lazyWithRetry(() => import("./pages/CaptureRulesPage"));
const PrivacyPage = lazyWithRetry(() => import("./pages/PrivacyPage"));
const LandingPage = SHOW_MARKETING_PAGES ? lazyWithRetry(() => import("./pages/LandingPage")) : null;
const ZooLandingPage = SHOW_MARKETING_PAGES ? lazyWithRetry(() => import("./pages/ZooLandingPage")) : null;
const AssociationLandingPage = SHOW_MARKETING_PAGES ? lazyWithRetry(() => import("./pages/AssociationLandingPage")) : null;
const CompleteProfilePage = lazyWithRetry(() => import("./pages/CompleteProfilePage"));
const ContentIndexPage = SHOW_MARKETING_PAGES ? lazyWithRetry(() => import("./pages/ContentIndexPage")) : null;
const ArticlePage = SHOW_MARKETING_PAGES ? lazyWithRetry(() => import("./pages/ArticlePage")) : null;
const SpeciesIndexPage = SHOW_MARKETING_PAGES ? lazyWithRetry(() => import("./pages/SpeciesIndexPage")) : null;
const SpeciesPage = SHOW_MARKETING_PAGES ? lazyWithRetry(() => import("./pages/SpeciesPage")) : null;



const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, loading, needsUsername } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!session) {
    if(location.pathname==='/family' && new URLSearchParams(location.search).get('checkout')==='auto') {
      sessionStorage.setItem('faunex.familyCheckoutReturn',location.pathname+location.search);
    }
    return <Navigate to="/auth" replace />;
  }
  if (needsUsername && location.pathname !== '/complete-profile') return <Navigate to="/complete-profile" replace />;
  const invitation=sessionStorage.getItem('faunex.familyReturn');
  if(!needsUsername && invitation && /^[0-9a-f]{64}$/.test(invitation)) {
    return <Navigate to={`/family/invite?token=${invitation}`} replace />;
  }
  return <>{children}</>;
};

const AdminRoute = ({ children, allowModerator = false }: { children: React.ReactNode; allowModerator?: boolean }) => {
  const { session, loading } = useAuth();
  const [isAdmin, setIsAdmin] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    if (!session?.user) return;
    import("@/integrations/supabase/client").then(({ supabase }) => {
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .in("role", allowModerator ? ["admin", "moderator"] : ["admin"])
        .then(({ data }) => setIsAdmin((data ?? []).length > 0));
    });
  }, [session, allowModerator]);

  if (loading || isAdmin === null) return <LoadingScreen />;
  if (!session) return <Navigate to="/auth" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) {
    const checkout=sessionStorage.getItem('faunex.familyCheckoutReturn');
    if(checkout?.startsWith('/family?') && new URLSearchParams(checkout.split('?')[1]).get('checkout')==='auto') {
      sessionStorage.removeItem('faunex.familyCheckoutReturn');
      return <Navigate to={checkout} replace />;
    }
    const invitation=new URLSearchParams(window.location.search).get('familyInvite')??sessionStorage.getItem('faunex.familyReturn');
    if(invitation && /^[0-9a-f]{64}$/.test(invitation)) {
      sessionStorage.removeItem('faunex.familyReturn');
      return <Navigate to={`/family/invite?token=${invitation}`} replace />;
    }
    return <Navigate to="/home" replace />;
  }
  return <>{children}</>;
};

const LandingRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <Navigate to="/home" replace />;
  return <>{children}</>;
};

// Ancienne route /collection : redirige vers Mon Faunex en conservant les
// paramètres (ex. ?capture=… des liens de notifications et de partage).
const CollectionRedirect = () => {
  const location = useLocation();
  // Une recherche d'espèce doit ouvrir les résultats du Bestiaire, pas Mon Faunex.
  const params = new URLSearchParams(location.search);
  if (params.get('q') && !params.get('tab')) params.set('tab', 'categories');
  const search = params.toString();
  return <Navigate to={`/home${search ? `?${search}` : ''}`} replace />;
};

// Marque la première connexion comme gérée après un court délai :
// les popups (Splash de niveau, quêtes du jour) ne s'affichent qu'à partir
// de la visite suivante — remplace l'ancienne popup d'installation PWA.
const FirstLoginMarker = () => {
  const { session } = useAuth();
  React.useEffect(() => {
    if (!session?.user) return;
    if (!isFirstLogin(session.user.id)) return;
    const timer = setTimeout(() => markFirstLoginDone(session.user.id), 5000);
    return () => clearTimeout(timer);
  }, [session]);
  return null;
};

const AppRoutes = () => {
  const location = useLocation();
  useSyncAccountLocale();
  const { session } = useAuth();
  useHeaderSync(session?.user?.id);
  const isCapturePage = location.pathname === '/capture' || location.pathname === '/apprendre';
  const isModerationPage = location.pathname === '/moderation' || location.pathname.startsWith('/admin/');
  const isPremiumPage = location.pathname === '/premium';
  const isPublicPage =
    location.pathname === '/' ||
    location.pathname.startsWith('/auth') ||
    location.pathname === '/reset-password' ||
    location.pathname === '/family/invite' ||
    location.pathname === '/complete-profile' ||
    location.pathname === '/legal' ||
    location.pathname === '/confidentialite' ||
    location.pathname === '/tarifs' ||
    location.pathname === '/zoo' ||
    location.pathname === '/associations' ||
    location.pathname === '/remboursement' ||
    location.pathname.startsWith('/guides') ||
    location.pathname.startsWith('/fonctionnalites') ||
    location.pathname.startsWith('/especes') ||
    location.pathname.startsWith('/u/');

  return (
    <>
      <EclatsActivity />
      <Suspense fallback={isPublicPage ? <LoadingScreen /> : <NavigationSkeleton />}>
        <PageTransition>
        <Routes>
          <Route
            path="/"
            element={
              SHOW_MARKETING_PAGES && LandingPage ? (
                <LandingRoute><LandingPage /></LandingRoute>
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />

          <Route path="/auth" element={<AuthRoute><AuthPage /></AuthRoute>} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/native-callback" element={<NativeAuthCallbackPage />} />
          <Route path="/auth/native-bridge" element={<NativeAuthBridgePage />} />
          <Route path="/complete-profile" element={<ProtectedRoute><CompleteProfilePage /></ProtectedRoute>} />
          <Route path="/home" element={<ProtectedRoute><BestiairePage /></ProtectedRoute>} />
          <Route path="/eclats" element={<ProtectedRoute><EclatsPage /></ProtectedRoute>} />
          <Route path="/defis" element={<ProtectedRoute><ChallengesPage /></ProtectedRoute>} />
          <Route path="/apprendre" element={<ProtectedRoute><LearningPage /></ProtectedRoute>} />
          <Route path="/carnet" element={<ProtectedRoute><FieldJournalPage /></ProtectedRoute>} />
          <Route path="/admin/apprendre" element={<AdminRoute><AdminLearningPage /></AdminRoute>} />
          <Route path="/collection" element={<CollectionRedirect />} />
          <Route path="/capture" element={<ProtectedRoute><CapturePage /></ProtectedRoute>} />
          <Route path="/profile" element={<Navigate to="/home?profile=1" replace />} />
          <Route path="/feed" element={<Navigate to="/explorers" replace />} />
          <Route path="/explorers" element={<ProtectedRoute><ExplorersPage /></ProtectedRoute>} />
          <Route path="/explorer/:userId/collection" element={<ProtectedRoute><FriendCollectionPage /></ProtectedRoute>} />
          <Route path="/bestiaire" element={<CollectionRedirect />} />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="/moderation" element={<AdminRoute allowModerator><ModerationPage /></AdminRoute>} />
          <Route path="/admin/collections" element={<AdminRoute><AdminCollectionsPage /></AdminRoute>} />
          <Route path="/advent/:id" element={<ProtectedRoute><AdventCalendarPage /></ProtectedRoute>} />
          <Route path="/quests" element={<Navigate to="/home?tab=badges" replace />} />
          <Route path="/premium" element={<ProtectedRoute><PremiumPage /></ProtectedRoute>} />
          <Route path="/family" element={<ProtectedRoute><FamilyPage /></ProtectedRoute>} />
          <Route path="/family/invite" element={<FamilyInvitePage />} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/legal" element={<LegalPage />} />
          <Route path="/confidentialite" element={<PrivacyPage />} />
          <Route path="/tarifs" element={<PricingPage />} />
          <Route path="/remboursement" element={<RefundPolicyPage />} />
          <Route path="/regles-captures" element={<CaptureRulesPage />} />
          <Route path="/u/:username" element={<ShareProfilePage />} />
          {SHOW_MARKETING_PAGES && ContentIndexPage && ArticlePage && (
            <>
              <Route path="/guides" element={<ContentIndexPage type="guide" />} />
              <Route path="/guides/:slug" element={<ArticlePage type="guide" />} />
              <Route path="/fonctionnalites" element={<ContentIndexPage type="usecase" />} />
              <Route path="/fonctionnalites/:slug" element={<ArticlePage type="usecase" />} />
            </>
          )}
          {SHOW_MARKETING_PAGES && SpeciesIndexPage && SpeciesPage && (
            <>
              <Route path="/especes" element={<SpeciesIndexPage />} />
              <Route path="/especes/:slug" element={<SpeciesPage />} />
            </>
          )}
          {SHOW_MARKETING_PAGES && ZooLandingPage && (
            <Route path="/zoo" element={<ZooLandingPage />} />
          )}
          {SHOW_MARKETING_PAGES && AssociationLandingPage && (
            <Route path="/associations" element={<AssociationLandingPage />} />
          )}

          <Route path="*" element={<NotFound />} />
        </Routes>
        </PageTransition>
      </Suspense>
      {!isCapturePage && !isModerationPage && !isPremiumPage && !isPublicPage && location.pathname !== '/eclats' && <BottomNav />}

      {!isPremiumPage && location.pathname !== '/apprendre' && !location.pathname.startsWith('/admin/apprendre') && (
        <>
          <PushPermissionPrompt />
          <LevelUpCelebration />

        </>
      )}
      <FirstLoginMarker />
    </>
  );
};

const App = () => (
  <AppErrorBoundary>
    <ThemeProvider attribute="class" defaultTheme="light" forcedTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <BrowserRouter>
            <Sonner />
            <ShareSheet />
            <ScrollToTop />
            <AuthProvider>
              <ProfileDrawerProvider>
                <AppRoutes />
              </ProfileDrawerProvider>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </AppErrorBoundary>
);

export default App;
