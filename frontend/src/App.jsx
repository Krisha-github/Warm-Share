import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Layout from "./components/Layout";
import Placeholder from "./pages/Placeholder";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/"            element={<Placeholder title="Dashboard" />} />
            <Route path="/marketplace" element={<Placeholder title="Donation Marketplace" />} />
            <Route path="/allocation"  element={<Placeholder title="Smart Allocation" />} />
            <Route path="/deliveries"  element={<Placeholder title="Volunteer & Delivery" />} />
            <Route path="/map"         element={<Placeholder title="Live Relief Map" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
