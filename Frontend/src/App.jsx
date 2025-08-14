import Header from "./components/Header";
import FormComponent from "./components/Form";
import JobsTable from "./components/JobsTable";

function App() {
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
}

export default App;
