import { cvFileName } from "@cv-guider/core";

export function App() {
  return (
    <main>
      <h1>CVGuider</h1>
      <p>
        Your CV will download as{" "}
        <code>{cvFileName("Alex Morgan", "English", "pdf")}</code>
      </p>
    </main>
  );
}
