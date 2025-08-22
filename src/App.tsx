import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { SocketProvider } from "@/contexts/SocketContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Layout } from "./components/layout/Layout";
import Dashboard from "./pages/Dashboard";
import { DocumentEditor } from "./pages/DocumentEditor";
import FileManager from "./pages/FileManager";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <SocketProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={
                <ProtectedRoute>
                  <Layout><Dashboard /></Layout>
                </ProtectedRoute>
              } />
              <Route path="/documents" element={
                <ProtectedRoute>
                  <Layout><div className="p-6"><h1>All Documents</h1></div></Layout>
                </ProtectedRoute>
              } />
              <Route path="/files" element={
                <ProtectedRoute>
                  <Layout><FileManager /></Layout>
                </ProtectedRoute>
              } />
              <Route path="/doc/:id" element={
                <ProtectedRoute>
                  <Layout><DocumentEditor /></Layout>
                </ProtectedRoute>
              } />
              <Route path="/doc/new" element={
                <ProtectedRoute>
                  <Layout><DocumentEditor /></Layout>
                </ProtectedRoute>
              } />
              <Route path="/reviews" element={
                <ProtectedRoute>
                  <Layout><div className="p-6"><h1>Reviews</h1></div></Layout>
                </ProtectedRoute>
              } />
              <Route path="/review/:id" element={
                <ProtectedRoute>
                  <Layout><div className="p-6"><h1>Review Page</h1></div></Layout>
                </ProtectedRoute>
              } />
              <Route path="/diff" element={
                <ProtectedRoute>
                  <Layout><div className="p-6"><h1>Diff & Merge View</h1></div></Layout>
                </ProtectedRoute>
              } />
              <Route path="/settings" element={
                <ProtectedRoute>
                  <Layout><div className="p-6"><h1>Settings</h1></div></Layout>
                </ProtectedRoute>
              } />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </SocketProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;