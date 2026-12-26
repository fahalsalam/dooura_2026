import { BrowserRouter, HashRouter } from "react-router-dom";

import { AppRouter } from "@/app/routes/AppRouter";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { CurrencyProvider } from "@/app/providers/CurrencyProvider";
import { BrandingProvider } from "@/app/providers/BrandingProvider";
import { Toaster } from "@/components/ui/sonner";
import { UpdateAvailableBanner } from "@/components/UpdateAvailableBanner";

/**
 * Packaged Electron loads via file://. BrowserRouter turns /login into
 * file:///C:/login on Windows (blank page). HashRouter keeps routes in the
 * hash: .../index.html#/login. Web (http/https) keeps BrowserRouter.
 */
const Router =
  typeof window !== "undefined" && window.location.protocol === "file:"
    ? HashRouter
    : BrowserRouter;

function App() {
  return (
    <ThemeProvider>
      <CurrencyProvider>
        <BrandingProvider>
          <Router>
            <AppRouter />
          </Router>
        </BrandingProvider>
      </CurrencyProvider>
      <Toaster />
      {/* Watches for a newer deployed build; renders nothing until there is one. */}
      <UpdateAvailableBanner />
    </ThemeProvider>
  );
}

export default App;
