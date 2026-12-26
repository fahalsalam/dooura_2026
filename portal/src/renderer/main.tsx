import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from "react-redux";
import App from './App';
import './index.css';

import { QueryClient, QueryClientProvider } from "react-query";
import { store } from "@/store";
import { loadAndApplyAccent } from "@/lib/accent";
import { loadCachedCurrency } from "@/lib/currency";

// Re-apply the tenant's saved accent color before first paint (no flash of the
// default indigo). The Branding page refreshes this from the API after login.
loadAndApplyAccent();

// Same idea for the tenant currency: restore the last known one so money never
// renders un-prefixed while the company profile is still in flight.
loadCachedCurrency();

const queryClient = new QueryClient();


ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </Provider>
  </React.StrictMode>
);
