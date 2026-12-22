import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ChainMismatchBanner } from "./components/ChainMismatchBanner";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Footer } from "./components/Footer";
import { Header, MobileDock } from "./components/Header";
import { IndexerStatusBanner } from "./components/IndexerStatusBanner";
import { ScrollToTop } from "./components/ScrollToTop";
import { SnekLoader } from "./components/Snek";
import { Toasts } from "./components/Toasts";
import { WalletNotices } from "./components/WalletNotices";
import { ToastProvider } from "./hooks/useToasts";
import { WalletProvider } from "./hooks/useWallet";

const Home = lazy(() => import("./routes/Home"));
const Market = lazy(() => import("./routes/Market"));
const Collections = lazy(() => import("./routes/Collections"));
const CollectionDetail = lazy(() => import("./routes/CollectionDetail"));
const TokenDetail = lazy(() => import("./routes/TokenDetail"));
const Create = lazy(() => import("./routes/Create"));
const Profile = lazy(() => import("./routes/Profile"));
const Activity = lazy(() => import("./routes/Activity"));

export default function App() {
  return (
    <ToastProvider>
      <WalletProvider>
        <BrowserRouter>
          <ScrollToTop />
          <div className="flex min-h-dvh flex-col">
            <Header />
            <ChainMismatchBanner />
            <IndexerStatusBanner />
            <main className="flex-1">
              <Pages />
            </main>
            <Footer />
          </div>
          <MobileDock />
          <WalletNotices />
          <Toasts />
        </BrowserRouter>
      </WalletProvider>
    </ToastProvider>
  );
}

function Pages() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname}>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/market" element={<Market />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/collections/:contract" element={<CollectionDetail />} />
          <Route path="/collections/:contract/token/:tokenId" element={<TokenDetail />} />
          <Route path="/create" element={<Create />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/:address" element={<Profile />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

function PageFallback() {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status" aria-label="Loading">
      <SnekLoader className="size-10" />
    </div>
  );
}
