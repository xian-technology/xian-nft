import { Heart } from "lucide-react";
import { useTransaction } from "../hooks/useTransaction";
import { useWallet } from "../hooks/useWallet";
import { likeToken, type TokenMetadata } from "../lib/nft";
import { SnekLoader } from "./Snek";

export function LikeButton({ token, liked, onLiked }: {
  token: TokenMetadata;
  liked: boolean;
  onLiked: () => void;
}) {
  const wallet = useWallet();
  const { busy, send } = useTransaction<"like">();

  const likes = token.likes === 1 ? "1 like" : `${token.likes} likes`;

  async function like() {
    if (!wallet.account) {
      await wallet.connect();
      return;
    }
    const messages = { done: "Liked", detail: token.name, failed: "Could not like this piece" };
    if (await send("like", (signer) => likeToken(signer, token.contract, token.tokenId), messages)) onLiked();
  }

  return (
    <button
      type="button"
      className="btn btn-sm shrink-0 disabled:opacity-100"
      onClick={like}
      disabled={liked || busy !== null}
      aria-label={liked ? `You like this. ${likes}` : `Like. ${likes}`}
    >
      {busy ? <SnekLoader /> : <Heart key={String(liked)} size={16} className={liked ? "pop fill-danger text-danger" : ""} />}
      {token.likes}
    </button>
  );
}
