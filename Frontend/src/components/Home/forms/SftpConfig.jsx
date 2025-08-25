import React from "react";
import { FormRow } from "@/components/Home/forms";

const SftpConfig = ({ form, isActive }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <FormRow
        form={form}
        name="sftp.host"
        label="SFTP Host *"
        placeholder="Enter SFTP host"
        rules={{
          required: isActive ? "SFTP Host is required" : false,
        }}
      />
      <FormRow
        form={form}
        name="sftp.port"
        label="SFTP Port *"
        placeholder="Enter SFTP port"
        rules={{
          required: isActive ? "SFTP Port is required" : false,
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
          required: isActive ? "SFTP Username is required" : false,
        }}
      />
      <FormRow
        form={form}
        name="sftp.password"
        label="SFTP Password *"
        placeholder="Enter SFTP password"
        type="password"
        rules={{
          required: isActive ? "SFTP Password is required" : false,
        }}
      />
      <FormRow
        form={form}
        name="sftp.path"
        label="SFTP Path *"
        placeholder="Enter SFTP path"
        rules={{
          required: isActive ? "SFTP Path is required" : false,
        }}
      />
    </div>
  );
};

export default SftpConfig;
