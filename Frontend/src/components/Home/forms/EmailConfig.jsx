import React from "react";
import { FormRow } from "@/components/Home/forms";
import { validateMultipleEmails } from "@/lib/emailValidation";

const EmailConfig = ({ form, isActive }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <FormRow
        form={form}
        type="text"
        name="email.recipient"
        label="Recipient Email(s) *"
        placeholder="user1@example.com, user2@example.com"
        description="Enter single email or multiple emails separated by commas"
        rules={{
          required: isActive ? "Recipient Email is required" : false,
          validate: validateMultipleEmails,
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
