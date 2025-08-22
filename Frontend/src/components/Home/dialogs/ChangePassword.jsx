import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { UserIcon, Lock, Eye, EyeOff } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const ChangePassword = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChangePassword = async () => {
    try {
      setIsLoading(true);
      
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/users/change-password`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            currentPassword: currentPassword,
            newPassword: newPassword,
            confirmNewPassword: confirmNewPassword,
          }),
        }
      );
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success("Password changed successfully");
        setIsOpen(false);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
      } else {
        toast.error(data.message || "Failed to change password");
      }
    } catch (error) {
      console.error("Change password error:", error);
      toast.error("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger>
          <Button 
            variant="ghost" 
            size="sm" 
            type="button"
            className="flex items-center gap-2 text-foreground/80 hover:text-foreground hover:bg-primary/10 transition-colors"
          >
            <UserIcon className="w-4 h-4" />
            Change Password
          </Button>
        </DialogTrigger>
        <DialogContent className="bg-background/95 backdrop-blur-sm border border-muted/30 shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-primary flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Change Password
            </DialogTitle>
            <DialogDescription className="text-muted-foreground/80">
              Update your account password to keep your account secure.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-6 py-4">
            {/* Current Password */}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground/90">
                Current Password
              </Label>
              <div className="relative">
                <Input
                  type={showCurrentPassword ? "text" : "password"}
                  placeholder="Enter your current password"
                  className="h-11 bg-background/60 border-2 border-muted/30 rounded-xl focus:border-primary/50 focus:outline-none text-sm font-medium pr-12"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 h-8 w-8 p-0 hover:bg-primary/10"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                >
                  {showCurrentPassword ? (
                    <EyeOff className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <Eye className="w-4 h-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>

            {/* New Password */}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground/90">
                New Password
              </Label>
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Enter your new password"
                  className="h-11 bg-background/60 border-2 border-muted/30 rounded-xl focus:border-primary/50 focus:outline-none text-sm font-medium pr-12"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 h-8 w-8 p-0 hover:bg-primary/10"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <Eye className="w-4 h-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground/90">
                Confirm New Password
              </Label>
              <div className="relative">
                <Input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm your new password"
                  className="h-11 bg-background/60 border-2 border-muted/30 rounded-xl focus:border-primary/50 focus:outline-none text-sm font-medium pr-12"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 h-8 w-8 p-0 hover:bg-primary/10"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <Eye className="w-4 h-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              className="h-11 px-8 rounded-xl bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20 transition-all duration-200 ease-in-out hover:from-primary/90 hover:to-primary/70 hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-primary/40 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
              onClick={handleChangePassword}
              disabled={isLoading || !currentPassword || !newPassword || !confirmNewPassword}
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Changing Password...
                </div>
              ) : (
                "Change Password"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ChangePassword;
