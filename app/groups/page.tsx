"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { makeInviteCode } from "@/lib/invite";

export default function NewGroupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [cutoff, setCutoff] = useState("23:00");
  const [loading, setLoading] = useState(false);

  const createGroup = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const { data: u, error: uerr } = await supabase.auth.getUser();
      if (uerr) throw uerr;

      const user = u.user;
      if (!user) {
        router.push("/login");
        return;
      }

      const invite = makeInviteCode();

      // 1) groups作成
      const { data: g, error: e1 } = await supabase
        .from("groups")
        .insert({
          name: name.trim() || "My Group",
          admin_user_id: user.id,
          cutoff_time: cutoff,
          invite_code: invite,
        })
        .select("id")
        .single();

      if (e1) throw e1;
      if (!g?.id) throw new Error("グループIDが取得できませんでした");

      // 2) 自分をmembersに追加（admin）
      const { error: e2 } = await supabase.from("group_members").insert({
        group_id: g.id,
        user_id: user.id,
        role: "admin",
      });

      if (e2) throw e2;

      alert("グループを作成しました！");
      router.push("/groups");
    } catch (e: any) {
      // AbortError は環境/中断の可能性が高いので、メッセージを少し丁寧に
      const msg =
        e?.name === "AbortError"
          ? "通信が中断されました。もう一度押してみてください（webpack起動推奨）。"
          : e?.message ?? "作成に失敗しました";
      alert(msg);
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white shadow-lg rounded-2xl p-6 w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-center">グループ作成</h1>

        <label className="block text-sm font-semibold mb-1">グループ名</label>
        <input
          className="w-full border rounded-lg p-3 mb-4"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例：家族 / バスケ部 / 友達"
        />

        <label className="block text-sm font-semibold mb-1">締切（発表時刻）</label>
        <input
          type="time"
          className="w-full border rounded-lg p-3 mb-6"
          value={cutoff}
          onChange={(e) => setCutoff(e.target.value)}
        />

        <button
          onClick={createGroup}
          disabled={loading}
          className="w-full py-3 rounded-lg bg-blue-500 text-white shadow hover:shadow-lg active:scale-95 transition disabled:opacity-50"
        >
          {loading ? "作成中..." : "作成する"}
        </button>

        <a href="/groups" className="block text-center mt-6 text-blue-600 underline">
          ← 戻る
        </a>
      </div>
    </div>
  );
}
