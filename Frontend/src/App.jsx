import { Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import AdminPanel from "./pages/AdminPanel";
import { useEffect, useState, useRef } from "react";
import { LoadingSpinner } from "@/components/shared";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const isInitialMount = useRef(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Only show loading spinner on initial mount
        if (isInitialMount.current) {
          setIsLoading(true);
        }
        
        const response = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/users/check-auth`,
          {
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          setIsLoggedIn(data.success);
          if (data.success && data.user) {
            setIsAdmin(data.user.role === "ADMIN");
          } else {
            setIsAdmin(false);
          }
        } else {
          setIsLoggedIn(false);
          setIsAdmin(false);
        }
      } catch (error) {
        console.error("Auth check failed:", error);
        setIsLoggedIn(false);
        setIsAdmin(false);
      } finally {
        if (isInitialMount.current) {
          setIsLoading(false);
          isInitialMount.current = false;
        }
      }
    };

    checkAuth();

    // Check auth status every 5 minutes to ensure session is still valid
    const authInterval = setInterval(checkAuth, 5 * 60 * 1000);

    return () => clearInterval(authInterval);
  }, []);
  // Show loading spinner while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingSpinner
          size="lg"
          text="Checking authentication..."
          showText={true}
        />
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={isLoggedIn ? <Home isAdmin={isAdmin} /> : <Navigate to="/login" />}
      />
      <Route
        path="/login"
        element={isLoggedIn ? <Navigate to="/" /> : <Login />}
      />
      <Route
        path="/admin-panel"
        element={
          isLoggedIn && isAdmin ? <AdminPanel isAdmin={isAdmin} /> : <Navigate to="/login" />
        }
      />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default App;
