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
      // ✅ セッション確認（JWTが無いとRLSで弾かれる）
      const { data: sess } = await supabase.auth.getSession();
      const sessionUser = sess.session?.user ?? null;

      const { data: u, error: uerr } = await supabase.auth.getUser();
      if (uerr) {
        alert("getUser error: " + uerr.message);
        return;
      }

      const user = u.user ?? sessionUser;
      if (!user) {
        alert("未ログインです。/login に移動します");
        router.push("/login");
        return;
      }

      const invite = makeInviteCode();

      // 1) groups insert
      const { data: g, error: e1 } = await supabase
        .from("groups")
        .insert({
          name: name.trim() || "My Group",
          admin_user_id: user.id,
          cutoff_time: cutoff,
          invite_code: invite,
        })
        .select("id, invite_code")
        .single();

      if (e1 || !g) {
        alert(
          "groups insert failed:\n" +
            JSON.stringify(
              {
                message: e1?.message,
                details: (e1 as any)?.details,
                hint: (e1 as any)?.hint,
                code: (e1 as any)?.code,
                status: (e1 as any)?.status,
                userId: user.id,
                hasSession: Boolean(sess.session),
              },
              null,
              2
            )
        );
        return;
      }

      // 2) group_members insert
      const { error: e2 } = await supabase.from("group_members").insert({
        group_id: g.id,
        user_id: user.id,
        role: "admin",
      });

      if (e2) {
        alert(
          "group_members insert failed:\n" +
            JSON.stringify(
              {
                message: e2.message,
                details: (e2 as any).details,
                hint: (e2 as any).hint,
                code: (e2 as any).code,
                status: (e2 as any).status,
                groupId: g.id,
              },
              null,
              2
            )
        );
        return;
      }

      alert(`グループ作成成功！ invite_code=${g.invite_code}`);
      router.push("/groups");
    } catch (e: any) {
      alert("unexpected error:\n" + (e?.message ?? String(e)));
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
