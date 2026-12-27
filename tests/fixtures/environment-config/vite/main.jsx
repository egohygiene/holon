import { createRoot } from "react-dom/client";

function Stage() {
  return (
    <p>
      {import.meta.env.VITE_SITE_STAGE}
      {import.meta.env.VITE_TOKEN}
      {import.meta.env.SERVER_TOKEN}
    </p>
  );
}

createRoot(document.getElementById("root")).render(<Stage />);
