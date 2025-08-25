import React from "react";
import FormRow from "../forms/FormRow";

const EditSftpConfig = ({ form }) => {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-primary">
        SFTP Configuration
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormRow
          form={form}
          name="sftpConfig.host"
          label="SFTP Host *"
          placeholder="Enter SFTP host"
          rules={{
            required: "SFTP host is required",
          }}
        />
        <FormRow
          form={form}
          name="sftpConfig.port"
          label="SFTP Port *"
          placeholder="Enter SFTP port"
          rules={{
            required: "SFTP port is required",
            pattern: {
              value: /^\d+$/,
              message: "Port must be a number",
            },
          }}
        />
        <FormRow
          form={form}
          name="sftpConfig.username"
          label="SFTP Username *"
          placeholder="Enter SFTP username"
          rules={{
            required: "SFTP username is required",
          }}
        />
        <FormRow
          form={form}
          name="sftpConfig.password"
          label="SFTP Password *"
          placeholder="Enter SFTP password"
          type="password"
          rules={{
            required: "SFTP password is required",
          }}
        />
        <FormRow
          form={form}
          name="sftpConfig.path"
          label="SFTP Path *"
          placeholder="Enter SFTP path"
          rules={{
            required: "SFTP path is required",
          }}
        />
      </div>
    </div>
  );
};

export default EditSftpConfig;
