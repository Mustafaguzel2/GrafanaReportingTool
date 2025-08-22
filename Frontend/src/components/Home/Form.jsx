import React, { useState, useEffect } from "react";
import { Form, FormDescription } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
import { toast, Toaster } from "sonner";
import { useSearchParams } from "react-router-dom";
import FormRow from "@/components/Home/FormRow";
import DateRangeFormRow from "@/components/Home/DateRangeFormRow";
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
              Schedule Dashboard
            </h2>
          </div>

          <div className="bg-gradient-to-br from-card/90 to-card/50 backdrop-blur-sm border-2 border-primary/10 rounded-2xl p-4 md:p-8 shadow-xl shadow-primary/5 max-h-[85vh] overflow-y-auto">
            <Form {...form} className="space-y-6">
              <FormDescription className="bg-gradient-to-br from-primary/80 to-primary/40 bg-clip-text text-transparent text-xl text-center mb-6 font-medium">
                Configure automated PDF exports for your dashboards
              </FormDescription>
              <form
                className="space-y-6"
                onSubmit={form.handleSubmit(onSubmit)}
              >
                <FormRow
                  form={form}
                  name="dashboardId"
                  label="Dashboard ID *"
                  placeholder="Enter dashboard ID (e.g., 12345)"
                  rules={{ required: "Dashboard ID is required" }}
                />

                <DateRangeFormRow
                  form={form}
                  name="dateRange"
                  label="Date Range *"
                  placeholder="Select time range"
                  rules={{ required: "Date Range is required" }}
                />

                <FormRow
                  form={form}
                  name="companyName"
                  label="Company Name *"
                  placeholder="Enter company name"
                  rules={{ required: "Company Name is required" }}
                />

                <FormRow
                  form={form}
                  name="cron"
                  label="Cron Schedule *"
                  placeholder="0 * * * * (every hour)"
                  rules={{ required: "Cron Schedule is required" }}
                  description="Enter the cron schedule for the dashboard export. For example, 0 * * * * (every hour)"
                />

                <div
                  className="w-full bg-muted/10 rounded-lg p-4 mb-2"
                  id="tab-content"
                >
                  <div className="flex gap-2 mb-4">
                    <Button
                      type="button"
                      variant={activeTab === "sftp" ? "default" : "outline"}
                      className="flex-1 h-10 font-medium hover:bg-primary/10"
                      onClick={() => handleTabChange("sftp")}
                    >
                      SFTP
                    </Button>
                    <Button
                      type="button"
                      variant={activeTab === "email" ? "default" : "outline"}
                      className="flex-1 h-10 font-medium hover:bg-primary/10"
                      onClick={() => handleTabChange("email")}
                    >
                      Email
                    </Button>
                  </div>

                  {/* Tab Content */}
                  <div className="w-full relative">
                    <div
                      className={`transition-all duration-300 ease-in-out ${
                        activeTab === "sftp"
                          ? "opacity-100 transform translate-x-0"
                          : "opacity-0 transform -translate-x-4 absolute inset-0 pointer-events-none"
                      }`}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormRow
                          form={form}
                          name="sftp.host"
                          label="SFTP Host *"
                          placeholder="Enter SFTP host"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Host is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.port"
                          label="SFTP Port *"
                          placeholder="Enter SFTP port"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Port is required"
                                : false,
                            pattern: {
                              value: /^\d+$/,
                              message: "Port must be a number",
                            },
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.username"
                          label="SFTP Username *"
                          placeholder="Enter SFTP username"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Username is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.password"
                          label="SFTP Password *"
                          placeholder="Enter SFTP password"
                          type="password"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Password is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.path"
                          label="SFTP Path *"
                          placeholder="Enter SFTP path"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Path is required"
                                : false,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      className={`transition-all duration-300 ease-in-out ${
                        activeTab === "email"
                          ? "opacity-100 transform translate-x-0"
                          : "opacity-0 transform translate-x-4 absolute inset-0 pointer-events-none"
                      }`}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormRow
                          form={form}
                          type="email"
                          name="email.recipient"
                          label="Recipient Email *"
                          placeholder="Enter recipient email"
                          rules={{
                            required:
                              activeTab === "email"
                                ? "Recipient Email is required"
                                : false,
                            pattern: {
                              value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                              message: "Invalid email address",
                            },
                          }}
                        />
                        <FormRow
                          form={form}
                          name="email.subject"
                          label="Email Subject *"
                          placeholder="Enter email subject"
                          rules={{
                            required:
                              activeTab === "email"
                                ? "Email Subject is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="email.body"
                          label="Email Body *"
                          placeholder="Enter email body"
                          type="textarea"
                          rules={{
                            required:
                              activeTab === "email"
                                ? "Email Body is required"
                                : false,
                          }}
                        />
                      </div>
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
                    {isSubmitting
                      ? "📅 Scheduling..."
                      : "📅 Schedule Dashboard"}
                  </Button>
                </div>
              </form>
            </Form>
          </div>
        </div>
      </div>
      <Toaster
        position="top-right"
        richColors
        toastOptions={{
          style: {
            background: "hsl(var(--card))",
            border: "1px solid hsl(var(--popover))",
            color: "hsl(var(--popover-foreground))",
          },
        }}
      />
    </main>
  );
};

export default FormComponent;
