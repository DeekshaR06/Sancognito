// OWNER: Part A. Placeholder from the scaffold; replace freely.
import { EventStatusSchema } from "@santashift/contracts";

export default function App() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-3xl font-bold text-pine">SantaShift</h1>
      <p className="text-cranberry">A fairer draw. A thoughtful gift.</p>
      <p className="mt-4 text-sm">Event states known to the app: {EventStatusSchema.options.length}</p>
    </main>
  );
}
