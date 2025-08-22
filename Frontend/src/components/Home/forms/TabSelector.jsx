import React from "react";
import { Button } from "@/components/ui/button";

const TabSelector = ({ activeTab, onTabChange }) => {
  return (
    <div className="flex gap-2 mb-4">
      <Button
        type="button"
        variant={activeTab === "sftp" ? "default" : "outline"}
        className="flex-1 h-10 font-medium hover:bg-primary/10"
        onClick={() => onTabChange("sftp")}
      >
        SFTP
      </Button>
      <Button
        type="button"
        variant={activeTab === "email" ? "default" : "outline"}
        className="flex-1 h-10 font-medium hover:bg-primary/10"
        onClick={() => onTabChange("email")}
      >
        Email
      </Button>
    </div>
  );
};

export default TabSelector;
