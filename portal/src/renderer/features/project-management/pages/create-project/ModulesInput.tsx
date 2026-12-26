import { Input } from "@/components/ui/input";
import { AddRow, RemoveButton, newId } from "@/components/form/ListInput";
import type { Module } from "./types";

/** Parts of the project, each with smaller parts. */
export function ModulesInput({ value, onChange }: { value: Module[]; onChange: (value: Module[]) => void }) {
  const change = (id: string, part: Partial<Module>) => onChange(value.map((module) => (module.id === id ? { ...module, ...part } : module)));
  const row = (title: string, rename: (title: string) => void, remove: () => void) => (
    <div className="flex items-center gap-2">
      <Input aria-label="Name" value={title} onChange={(event) => rename(event.target.value)} onKeyDown={(event) => event.key === "Enter" && event.preventDefault()} className="shadow-none" />
      <RemoveButton label={title || "module"} onClick={remove} />
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      {value.map((module) => (
        <div key={module.id} className="flex flex-col gap-2">
          {row(module.title, (title) => change(module.id, { title }), () => onChange(value.filter((other) => other.id !== module.id)))}
          <div className="ml-2 flex flex-col gap-2 border-l pl-4">
            {module.submodules.map((part) => (
              <div key={part.id}>
                {row(
                  part.title,
                  (title) => change(module.id, { submodules: module.submodules.map((other) => (other.id === part.id ? { ...other, title } : other)) }),
                  () => change(module.id, { submodules: module.submodules.filter((other) => other.id !== part.id) })
                )}
              </div>
            ))}
            <AddRow placeholder={`Add a part to ${module.title || "this module"}`} onAdd={(title) => change(module.id, { submodules: [...module.submodules, { id: newId("part"), title }] })} />
          </div>
        </div>
      ))}
      <AddRow placeholder="Add a module" onAdd={(title) => onChange([...value, { id: newId("module"), title, submodules: [] }])} />
    </div>
  );
}
