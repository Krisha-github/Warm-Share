import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./components/Toast";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Marketplace from "./pages/Marketplace";
import Allocation from "./pages/Allocation";
import Deliveries from "./pages/Deliveries";
import ReliefMap from "./pages/Map";
import "./styles/global.css";
import "./styles/components.css";

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/"            element={<Dashboard />} />
              <Route path="/marketplace" element={<Marketplace />} />
              <Route path="/allocation"  element={<Allocation />} />
              <Route path="/deliveries"  element={<Deliveries />} />
              <Route path="/map"         element={<ReliefMap />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
