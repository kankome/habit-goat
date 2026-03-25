"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function JoinPage() {
  const router = useRouter();
  const params = useParams();
  const raw = (params as any)?.code;
  const code = Array.isArray(raw) ? raw[0] : raw; // ✅ここが重要

  const [status, setStatus] = useState("参加処理中...");

  useEffect(() => {
    if (!code || typeof code !== "string") return;

    const run = async () => {
      const { data: sess } = await supabase.auth.getSession();
      const accessToken = sess.session?.access_token;

      const { data: u } = await supabase.auth.getUser();
      if (!u.user || !accessToken) {
        router.push("/login");
        return;
      }

      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, accessToken }),
      });

      const json = await res.json();

      if (!res.ok) {
        setStatus(json.error ?? "参加に失敗しました");
        return;
      }

      setStatus(`参加しました！：${json.groupName}`);
    };

    run();
  }, [code, router]);

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white shadow-lg rounded-2xl p-6 w-full max-w-md text-center">
        <h1 className="text-xl font-bold mb-4">グループ参加</h1>
        <p className="text-gray-700">{status}</p>

        <a href="/groups" className="inline-block mt-6 text-blue-600 underline">
          グループ一覧へ
        </a>
      </div>
    </div>
  );
}
