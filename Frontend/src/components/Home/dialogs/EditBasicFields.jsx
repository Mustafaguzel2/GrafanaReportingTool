import React from "react";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import TimeRangeSelector from "../ui/TimeRangeSelector";

const EditBasicFields = ({ form }) => {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-primary">
        Basic Settings
      </h3>
      <FormField
        control={form.control}
        name="dashboardId"
        render={({ field }) => (
          <FormItem className="flex flex-col gap-2">
            <FormLabel>Dashboard ID *</FormLabel>
            <FormControl>
              <Input {...field} disabled />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="companyName"
        render={({ field }) => (
          <FormItem className="flex flex-col gap-2">
            <FormLabel>Company Name *</FormLabel>
            <FormControl>
              <Input {...field} disabled />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="dateRange"
        render={({ field }) => (
          <FormItem className="flex flex-col gap-2">
            <FormLabel>Date Range *</FormLabel>
            <FormControl>
              <TimeRangeSelector
                value={field.value}
                onChange={field.onChange}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="cron"
        render={({ field }) => (
          <FormItem className="flex flex-col gap-2">
            <FormLabel>Cron Expression *</FormLabel>
            <FormControl>
              <Input
                {...field}
                placeholder="0 0 * * *"
                className="font-mono"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};

export default EditBasicFields;
