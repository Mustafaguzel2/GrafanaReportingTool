import { useTheme } from "@/hooks/useTheme"
import { Toaster as Sonner } from "sonner"

const Toaster = ({ ...props }) => {
  const { theme } = useTheme()

  return (
    <Sonner
      theme={theme === "system" ? "system" : theme}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "group toast group-[.toaster]:bg-background/95 group-[.toaster]:text-foreground group-[.toaster]:border-border/50 group-[.toaster]:shadow-xl group-[.toaster]:backdrop-blur-sm group-[.toaster]:rounded-xl group-[.toaster]:border-2",
          description: "group-[.toast]:text-muted-foreground/80",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:hover:bg-primary/90 group-[.toast]:rounded-lg group-[.toast]:px-4 group-[.toast]:py-2 group-[.toast]:text-sm group-[.toast]:font-medium",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground group-[.toast]:hover:bg-muted/80 group-[.toast]:rounded-lg group-[.toast]:px-4 group-[.toast]:py-2 group-[.toast]:text-sm group-[.toast]:font-medium",
          success: "group-[.toaster]:bg-success/10 group-[.toaster]:text-success-foreground group-[.toaster]:border-success/30 group-[.toaster]:shadow-success/20",
          error: "group-[.toaster]:bg-destructive/10 group-[.toaster]:text-destructive-foreground group-[.toaster]:border-destructive/30 group-[.toaster]:shadow-destructive/20",
          warning: "group-[.toaster]:bg-warning/10 group-[.toaster]:text-warning-foreground group-[.toaster]:border-warning/30 group-[.toaster]:shadow-warning/20",
          info: "group-[.toaster]:bg-info/10 group-[.toaster]:text-info-foreground group-[.toaster]:border-info/30 group-[.toaster]:shadow-info/20",
        },
        duration: 4000,
        position: "top-right",
        style: {
          "--normal-bg": "hsl(var(--background))",
          "--normal-text": "hsl(var(--foreground))",
          "--normal-border": "hsl(var(--border))",
          "--success-bg": "hsl(var(--success))",
          "--success-text": "hsl(var(--success-foreground))",
          "--success-border": "hsl(var(--success-border))",
          "--error-bg": "hsl(var(--destructive))",
          "--error-text": "hsl(var(--destructive-foreground))",
          "--error-border": "hsl(var(--destructive-border))",
          "--warning-bg": "hsl(var(--warning))",
          "--warning-text": "hsl(var(--warning-foreground))",
          "--warning-border": "hsl(var(--warning-border))",
          "--info-bg": "hsl(var(--info))",
          "--info-text": "hsl(var(--info-foreground))",
          "--info-border": "hsl(var(--info-border))",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
