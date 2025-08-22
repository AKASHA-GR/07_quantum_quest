import { useState } from "react";
import { useLocation } from "react-router-dom";
import { TopNavigation } from "./TopNavigation";
import { Sidebar } from "./Sidebar";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  return (
    <div className="layout-modern h-screen flex flex-col w-full">
      <TopNavigation 
        onToggleSidebar={toggleSidebar}
        sidebarCollapsed={sidebarCollapsed}
      />
      
      <div className="flex-1 flex overflow-hidden">
        <Sidebar 
          collapsed={sidebarCollapsed}
          currentPath={location.pathname}
        />
        
        <main className="main-content flex-1 overflow-auto bg-background-subtle">
          <div className="container-modern">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}