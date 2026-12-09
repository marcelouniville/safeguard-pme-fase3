import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function Logo({ href = "/", compacto = false }: { href?: string; compacto?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-semibold tracking-tight" aria-label="SafeGuard PME, página inicial">
      <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-primaria to-ciano text-white shadow-[0_6px_20px_-6px_var(--primaria)]">
        <ShieldCheck className="size-4.5" />
      </span>
      {!compacto && <span>SafeGuard <span className="text-primaria">PME</span></span>}
    </Link>
  );
}
