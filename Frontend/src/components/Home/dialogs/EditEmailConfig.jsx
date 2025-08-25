import React from "react";
import FormRow from "../forms/FormRow";

const EditEmailConfig = ({ form }) => {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-primary">
        Email Configuration
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormRow
          form={form}
          name="emailConfig.recipient"
          label="Email Recipient *"
          placeholder="Enter email recipient"
          rules={{
            required: "Email recipient is required",
            pattern: {
              value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
              message: "Please enter a valid email address",
            },
          }}
        />
        <FormRow
          form={form}
          name="emailConfig.subject"
          label="Email Subject *"
          placeholder="Enter email subject"
          rules={{
            required: "Email subject is required",
          }}
        />
      </div>
      <FormRow
        form={form}
        name="emailConfig.body"
        label="Email Body *"
        placeholder="Enter email body content"
        type="textarea"
        rules={{
          required: "Email body is required",
        }}
      />
    </div>
  );
};

export default EditEmailConfig;
