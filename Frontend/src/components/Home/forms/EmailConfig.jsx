import React from "react";
import { FormRow } from "@/components/Home/forms";

const EmailConfig = ({ form, isActive }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <FormRow
        form={form}
        type="email"
        name="email.recipient"
        label="Recipient Email *"
        placeholder="Enter recipient email"
        rules={{
          required: isActive ? "Recipient Email is required" : false,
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
          required: isActive ? "Email Subject is required" : false,
        }}
      />
      <FormRow
        form={form}
        name="email.body"
        label="Email Body *"
        placeholder="Enter email body"
        type="textarea"
        rules={{
          required: isActive ? "Email Body is required" : false,
        }}
      />
    </div>
  );
};

export default EmailConfig;
