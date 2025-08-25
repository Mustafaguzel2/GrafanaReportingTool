import React from "react"
import { useTheme } from "@/hooks/useTheme"

const Layout = ({ children, className = "" }) => {
  const { theme } = useTheme()

  return (
    <div 
      className={`min-h-screen bg-background text-foreground transition-colors duration-200 ${className}`}
      data-theme={theme}
    >
      {children}
    </div>
  )
}

export default Layout
