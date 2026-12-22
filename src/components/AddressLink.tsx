import { Link } from "react-router-dom";
import { useWallet } from "../hooks/useWallet";
import { isSameAddress, shortAddress } from "../lib/format";
import { Avatar } from "./Avatar";

export function AddressLink({ address }: { address: string }) {
  const { account } = useWallet();
  return (
    <Link
      to={`/profile/${address}`}
      title={address}
      className="inline-flex min-w-0 items-center gap-2 font-medium hover:underline"
    >
      <Avatar address={address} className="size-5" />
      <span className="truncate">{isSameAddress(address, account) ? "You" : shortAddress(address)}</span>
    </Link>
  );
}
