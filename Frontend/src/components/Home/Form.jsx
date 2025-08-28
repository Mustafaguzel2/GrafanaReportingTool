import React, { useState, useEffect } from "react";
import { Form, FormDescription } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import {
  BasicJobFields,
  TabSelector,
  SftpConfig,
  EmailConfig,
} from "@/components/Home/forms";
import { describeCron } from "../../lib/cronValidation";

const FormComponent = ({ onJobCreated }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    return searchParams.get("tab") || "sftp";
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Set default tab in URL only on initial load and sync tab from URL
  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if (!urlTab) {
      setSearchParams((prev) => ({
        ...Object.fromEntries(prev),
        tab: "sftp",
      }));
    } else if (urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [searchParams, activeTab, setSearchParams]);

  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    setSearchParams((prev) => ({
      ...Object.fromEntries(prev),
      tab: newTab,
    }));
  };

  const form = useForm({
    defaultValues: {
      dashboardId: "",
      dateRange: "",
      companyName: "",
      cron: "",
      reportMode: "PDF",
      panelId: "",
      email: {
        recipient: "",
        subject: "",
        body: "",
      },
      sftp: {
        host: "",
        port: "",
        username: "",
        password: "",
        path: "",
      },
    },
    mode: "onChange",
  });

  const onSubmit = async (data) => {
    try {
      setIsSubmitting(true);

      // Validate cron expression
      const description = describeCron(data.cron);
      if (description === "Invalid cron expression") {
        toast.error("Invalid cron expression");
        return;
      }

      // Prepare the request payload based on the active tab
      const payload = {
        dashboardId: data.dashboardId,
        dateRange: data.dateRange,
        companyName: data.companyName,
        cron: data.cron,
        reportMode: data.reportMode,
        panelId: data.panelId,
        deliveryMethod: activeTab === "email" ? "EMAIL" : "SFTP",
        ...(activeTab === "email" && {
          emailConfig: {
            recipient: data.email.recipient,
            subject: data.email.subject,
            body: data.email.body,
          },
        }),
        ...(activeTab === "sftp" && {
          sftpConfig: {
            host: data.sftp.host,
            port: parseInt(data.sftp.port),
            username: data.sftp.username,
            password: data.sftp.password,
            path: data.sftp.path,
          },
        }),
      };

      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL || "http://localhost:3001"}/jobs`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to schedule dashboard");
      }

      const result = await response.json();

      toast.success("Dashboard scheduled successfully", {
        description: `Dashboard ID: ${data.dashboardId} scheduled for ${data.dateRange} with cron ${data.cron}`,
      });

      // Reset form
      form.reset();
      setSearchParams({});

      // Notify parent component to refresh jobs table
      if (onJobCreated) {
        onJobCreated(result);
      }
    } catch (error) {
      toast.error("Error scheduling dashboard", {
        description: error.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="container mx-auto px-4 py-4 md:py-8 min-h-screen">
      <div className="max-w-2xl mx-auto">
        <div className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold tracking-tight">
              Schedule Report
            </h2>
          </div>

          <div className="bg-gradient-to-br from-card/90 to-card/50 backdrop-blur-sm border-2 border-primary/10 rounded-2xl p-4 md:p-8 shadow-xl shadow-primary/5 max-h-[85vh] overflow-y-auto">
            <Form {...form} className="space-y-6">
              <FormDescription className="bg-gradient-to-br from-primary/80 to-primary/40 bg-clip-text text-transparent text-xl text-center mb-6 font-medium">
                Configure automated PDF or CSV exports for your reports
              </FormDescription>
              <form
                className="space-y-6"
                onSubmit={form.handleSubmit(onSubmit)}
              >
                <BasicJobFields form={form} />

                <div
                  className="w-full bg-muted/10 rounded-lg p-4 mb-2"
                  id="tab-content"
                >
                  <TabSelector
                    activeTab={activeTab}
                    onTabChange={handleTabChange}
                  />

                  {/* Tab Content */}
                  <div className="w-full relative">
                    <div
                      className={`transition-all duration-300 ease-in-out ${
                        activeTab === "sftp"
                          ? "opacity-100 transform translate-x-0"
                          : "opacity-0 transform -translate-x-4 absolute inset-0 pointer-events-none"
                      }`}
                    >
                      <SftpConfig form={form} isActive={activeTab === "sftp"} />
                    </div>

                    <div
                      className={`transition-all duration-300 ease-in-out ${
                        activeTab === "email"
                          ? "opacity-100 transform translate-x-0"
                          : "opacity-0 transform translate-x-4 absolute inset-0 pointer-events-none"
                      }`}
                    >
                      <EmailConfig
                        form={form}
                        isActive={activeTab === "email"}
                      />
                    </div>

                    {/* Invisible placeholder to maintain consistent height */}
                    <div className="invisible">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="min-h-[10px]"></div>
                        <div className="min-h-[10px]"></div>
                        <div className="min-h-[10px]"></div>
                        <div className="min-h-[10px]"></div>
                        <div className="min-h-[10px]"></div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="pt-2">
                  <Button
                    type="submit"
                    className="w-full h-11 text-base font-medium"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "📅 Scheduling..." : "📅 Schedule Report"}
                  </Button>
                </div>
              </form>
            </Form>
          </div>
        </div>
      </div>
    </main>
  );
};

export default FormComponent;
