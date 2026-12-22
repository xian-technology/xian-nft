import type { ComponentType } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Layers, Pencil, Upload } from "lucide-react";
import { DrawForm } from "../components/create/DrawForm";
import { RegisterCollection } from "../components/create/RegisterCollection";
import { UploadForm } from "../components/create/UploadForm";
import { PageHeader } from "../components/PageHeader";

type Mode = "upload" | "draw" | "register";

const MODES: { key: Mode; label: string; hint: string; icon: ComponentType<{ size?: number }>; form: ComponentType }[] = [
  { key: "draw", label: "Draw pixel art", hint: "Paint it here, frame by frame", icon: Pencil, form: DrawForm },
  { key: "upload", label: "Upload a file", hint: "Image, video, sound or text", icon: Upload, form: UploadForm },
  { key: "register", label: "Add a collection", hint: "Bring your own contract", icon: Layers, form: RegisterCollection }
];

export default function Create() {
  const [params] = useSearchParams();
  const mode = MODES.find(({ key }) => key === params.get("mode")) ?? MODES[0];
  const Form = mode.form;

  function modeAddress(key: Mode): string {
    const next = new URLSearchParams(params);
    next.set("mode", key);
    return `?${next}`;
  }

  return (
    <div className="shell">
      <PageHeader title="Create" description="Make a piece and mint it on the chain. You only need a wallet for the last step." />
      <nav aria-label="Ways to create" className="mb-8 grid grid-cols-3 gap-2 md:mb-10">
        {MODES.map(({ key, label, hint, icon: Icon }) => (
          <Link
            key={key}
            to={modeAddress(key)}
            replace
            aria-current={key === mode.key ? "page" : undefined}
            className={`notch flex flex-col items-center gap-2 px-2 py-3 text-center transition-colors md:flex-row md:gap-4 md:px-5 md:py-4 md:text-left focus-visible:-outline-offset-4 ${
              key === mode.key ? "bg-base-content text-base-100" : "bg-base-200 hover:bg-base-300"
            }`}
          >
            <Icon size={22} />
            <span>
              <span className="block text-sm font-bold md:text-base">{label}</span>
              <span className="hidden text-sm opacity-75 md:block">{hint}</span>
            </span>
          </Link>
        ))}
      </nav>
      <div key={mode.key} className="rise"><Form /></div>
    </div>
  );
}
