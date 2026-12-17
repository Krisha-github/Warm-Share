import { useAuth } from "../context/AuthContext";

export default function Placeholder({ title }) {
  const { role } = useAuth();
  return (
    <div>
      <h3>{title}</h3>
      <p style={{ color: "#666", marginTop: "0.5rem" }}>Viewing as: <strong>{role}</strong></p>
    </div>
  );
}
