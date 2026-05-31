import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import SnapshotsPage from "@/pages/SnapshotsPage";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/snapshots" element={<SnapshotsPage />} />
      </Routes>
    </Router>
  );
}
