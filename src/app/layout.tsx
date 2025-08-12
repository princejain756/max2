import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "../contexts/ThemeContext";
import { DeepLinkProvider } from "../contexts/DeepLinkContext";
import { Toaster } from "sonner";
import { TitleBar } from "./TitleBar";
import { useEffect } from "react";
import { useNavigate, useLocation } from "@tanstack/react-router";
import { useRunApp } from "@/hooks/useRunApp";
import { useAtomValue } from "jotai";
import { previewModeAtom } from "@/atoms/appAtoms";
import { useLocalAuth } from "../contexts/LocalAuthContext";
import { ProtectedRoute } from "../components/ProtectedRoute";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshAppIframe } = useRunApp();
  const previewMode = useAtomValue(previewModeAtom);
  const { user, loading } = useLocalAuth();
  const isAuthenticated = !!user;
  const isLoading = loading;
  
  console.log('🔐 Layout rendered with:', { isAuthenticated, isLoading, path: location.pathname });
  
  // Global keyboard listener for refresh events
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for Ctrl+R (Windows/Linux) or Cmd+R (macOS)
      if (event.key === "r" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault(); // Prevent default browser refresh
        if (previewMode === "preview") {
          refreshAppIframe(); // Use our custom refresh function instead
        }
      }
    };

    // Add event listener to document
    document.addEventListener("keydown", handleKeyDown);

    // Cleanup function to remove event listener
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [refreshAppIframe, previewMode]);

  // Handle authentication redirects
  useEffect(() => {
    console.log('🔐 Layout: Authentication state changed', {
      isLoading,
      isAuthenticated,
      currentPath: location.pathname
    });
    
    if (!isLoading) {
      if (!isAuthenticated && location.pathname !== "/login") {
        console.log('🔐 Layout: Redirecting to /login - user not authenticated');
        navigate({ to: "/login", replace: true });
      } else if (isAuthenticated && location.pathname === "/login") {
        console.log('🔐 Layout: Redirecting to / - user is authenticated');
        navigate({ to: "/", replace: true });
      } else {
        console.log('🔐 Layout: No redirect needed');
      }
    }
  }, [isAuthenticated, isLoading, location.pathname, navigate]);

  // Show authentication page if not authenticated
  if (!isAuthenticated && location.pathname !== "/login") {
    return (
      <ThemeProvider>
        <ProtectedRoute>
          {children}
        </ProtectedRoute>
        <Toaster richColors />
      </ThemeProvider>
    );
  }

  // Render the login route without app chrome so it can be truly full screen
  if (location.pathname === "/login") {
    return (
      <ThemeProvider>
        {/* No TitleBar / Sidebar wrapper here to allow full-screen login */}
        <div className="min-h-screen w-screen">
          {children}
        </div>
        <Toaster richColors />
      </ThemeProvider>
    );
  }

  return (
    <>
      <ThemeProvider>
        <DeepLinkProvider>
          <SidebarProvider>
            <TitleBar />
            <AppSidebar />
            <div className="flex h-screenish w-full overflow-x-hidden mt-12 mb-4 mr-4 border-t border-l border-border rounded-lg bg-background">
              {children}
            </div>
            <Toaster richColors />
          </SidebarProvider>
        </DeepLinkProvider>
      </ThemeProvider>
    </>
  );
}
