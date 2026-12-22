import { Link } from "react-router-dom";
import { LINKS } from "../lib/constants";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line pb-20 md:pb-0">
      <div className="shell flex flex-wrap items-center justify-between gap-x-10 gap-y-5 py-8 text-sm">
        <p className="flex items-center gap-2.5 font-semibold">
          <Logo size={18} /> The NFT market on Xian
        </p>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-muted" aria-label="More">
          <Link className="hover:text-base-content" to="/create?mode=register">Add a collection</Link>
          <a className="hover:text-base-content" href={LINKS.docs}>Docs</a>
          <a className="hover:text-base-content" href={LINKS.source}>Source code</a>
          <a className="hover:text-base-content" href={LINKS.site}>Xian</a>
        </nav>
      </div>
    </footer>
  );
}
