import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.tsx";
import { ApiError } from "./lib/api";
import { useAuthStore } from "./store/auth";

// Süresi geçmiş/geçersiz token'da (401) oturumu temizle: korumalı sorgular durur ve UI nazikçe
// "oyuncu seç" durumuna döner. Sayfa açılışında eski token yüzünden hata kutusunun yanıp sönmesini
// (retry + polling döngüsü) önler.
const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (err) => {
      if (err instanceof ApiError && err.status === 401) {
        useAuthStore.getState().clear();
      }
    },
  }),
  defaultOptions: { queries: { staleTime: 2000, retry: 1 } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
