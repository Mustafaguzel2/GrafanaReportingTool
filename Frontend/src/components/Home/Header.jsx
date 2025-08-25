import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui";
import logo from "@/assets/Reporting_A1_logo.png";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChangePassword } from "@/components/Home/dialogs";
import { ThemeToggle } from "@/components/shared";

const Header = () => {
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/users/check-auth`,
        {
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      const data = await response.json();
      setIsAdmin(data.user.role === "ADMIN");
    };
    checkAuth();
  }, []);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/users/logout`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (response.ok) {
        toast.success("Logged out successfully");
        // Force page reload to reset authentication state
        window.location.reload();
      } else {
        toast.error("Logout failed");
      }
    } catch (error) {
      console.error("Logout error:", error);
      toast.error("Network error during logout");
    } finally {
      setIsLoggingOut(false);
    }
  };
  // Smooth scroll function
  const scrollToSection = (sectionId) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "start",
        inline: "nearest",
      });
      return true; // Return true if scroll was successful
    }
    return false; // Return false if element not found
  };

  // Handle navigation with scroll
  const handleNavigationWithScroll = (sectionId) => {
    // Check if we're currently on the home page
    const isOnHomePage = window.location.pathname === "/";

    if (isOnHomePage) {
      // If already on home page, just scroll to section
      scrollToSection(sectionId);
    } else {
      // If not on home page, navigate to home page first
      navigate("/");
      // Use setTimeout to ensure navigation completes before scrolling
      setTimeout(() => {
        scrollToSection(sectionId);
      }, 100);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo and Brand Section */}
          <button onClick={() => navigate("/")}>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                {/* Logo Container */}
                <img
                  src={logo}
                  alt="A1 Dashboard Scheduler"
                  className="w-10 h-10 rounded-lg"
                />
                {/* Brand Text */}
                <div className="flex flex-col">
                  <h1 className="text-xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    A1 Dashboard Scheduler
                  </h1>
                  <p className="text-xs text-muted-foreground font-medium">
                    Automated Dashboard Scheduler
                  </p>
                </div>
              </div>
            </div>
          </button>

          {/* Navigation and Actions */}
          <div className="flex items-center space-x-4">
            {/* Navigation Links */}
            <nav className="hidden md:flex items-center space-x-6">
              <button
                onClick={() => handleNavigationWithScroll("schedule")}
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-200 cursor-pointer"
              >
                Schedule
              </button>
              <button
                onClick={() => handleNavigationWithScroll("table")}
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-200 cursor-pointer"
              >
                Jobs Table
              </button>
              {isAdmin && (
                <button
                  onClick={() => navigate("/admin-panel")}
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-200 cursor-pointer"
                >
                  Admin Panel
                </button>
              )}
            </nav>

            <ChangePassword />

            {/* Divider */}
            <div className="hidden md:block w-px h-6 bg-border"></div>

            {/* Logout Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-200"
            >
              {isLoggingOut ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                  Logging out...
                </div>
              ) : (
                "Logout"
              )}
            </Button>

            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Mobile Menu Button */}
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden h-10 w-10 p-0"
              aria-label="Open menu"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
