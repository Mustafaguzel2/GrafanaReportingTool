import React from "react";
import logo from "@/assets/Reporting_A1_logo.png";
import { Button } from "@/components/ui";
import { ThemeToggle } from "@/components/shared";

const LoginHeader = () => {

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo and Brand Section */}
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
    </header>
  );
};

export default LoginHeader;
