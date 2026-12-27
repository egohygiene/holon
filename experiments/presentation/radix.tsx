import * as Collapsible from "@radix-ui/react-collapsible";
import "./presentation.css";

export function Disclosure() {
  return (
    <section className="panel" aria-label="Project settings">
      <Collapsible.Root>
        <Collapsible.Trigger className="button">Project details</Collapsible.Trigger>
        <Collapsible.Content>
          <p>Your changes stay local.</p>
        </Collapsible.Content>
      </Collapsible.Root>
    </section>
  );
}
