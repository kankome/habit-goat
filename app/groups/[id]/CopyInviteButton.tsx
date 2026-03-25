"use client";

type Props = {
  inviteCode: string;
};

export default function CopyInviteButton({ inviteCode }: Props) {
  const handleCopy = async () => {
    await navigator.clipboard.writeText(
      `${window.location.origin}/join/${inviteCode}`
    );
    alert("リンクをコピーしました！");
  };

  return (
    <button
      onClick={handleCopy}
      className="w-full rounded-xl bg-blue-500 py-3 text-sm font-semibold text-white transition hover:bg-blue-600"
    >
      招待リンクをコピー
    </button>
  );
}