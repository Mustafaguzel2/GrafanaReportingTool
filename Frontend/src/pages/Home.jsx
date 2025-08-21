import React from "react";
import Header from "../components/Home/Header";
import FormComponent from "../components/Home/Form";
import JobsTable from "../components/Home/JobsTable";

const Home = () => {
  return (
    <div
      className="min-h-screen bg-background"
      style={{ scrollBehavior: "smooth" }}
    >
      <Header />
      <div id="schedule" className="container mx-auto px-4 py-4">
        <FormComponent />
      </div>
      <div id="table" className="container mx-auto px-4 py-4">
        <JobsTable />
      </div>
    </div>
  );
};

export default Home;
