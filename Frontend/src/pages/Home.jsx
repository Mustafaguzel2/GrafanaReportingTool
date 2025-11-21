import React from "react";
import { Layout } from "@/components/shared";
import { Header, Form as FormComponent, JobsTable } from "@/components/Home";

const Home = ({ isAdmin = false }) => {
  return (
    <Layout style={{ scrollBehavior: "smooth" }}>
      <Header isAdmin={isAdmin} />
      <div id="schedule" className="container mx-auto px-4 py-4">
        <FormComponent />
      </div>
      <div id="table" className="container mx-auto px-4 py-4">
        <JobsTable />
      </div>
    </Layout>
  );
};

export default Home;
