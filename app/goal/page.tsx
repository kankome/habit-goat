"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

const KEY_CATEGORY = "monthly-category";
const KEY_GOAL = "monthly-goal";
const KEY_DEADLINE = "daily-deadline";

export default function GoalPage() {
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const [goal, setGoal] = useState("");
  const [deadline, setDeadline] = useState("23:00");

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;

      if (!user) {
        window.location.href = "/login";
        return;
      }

      // DBから読む
      const { data: row, error } = await supabase
        .from("goals")
        .select("category, goal, deadline")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!error && row) {
        setCategory(row.category ?? "");
        setGoal(row.goal ?? "");
        setDeadline(row.deadline ?? "23:00");
      } else {
        // 初回はlocalStorageから移行
        const lc = localStorage.getItem(KEY_CATEGORY);
        const lg = localStorage.getItem(KEY_GOAL);
        const ld = localStorage.getItem(KEY_DEADLINE);
        if (lc) setCategory(lc);
        if (lg) setGoal(lg);
        if (ld) setDeadline(ld);
      }

      setLoading(false);
    };

    init();
  }, []);

  const handleSave = async () => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;

    if (!user) {
      window.location.href = "/login";
      return;
    }

    const payload = {
      user_id: user.id,
      category: category.trim(),
      goal: goal.trim(),
      deadline,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("goals").upsert(payload);
    if (error) return alert(error.message);

    // localStorage掃除（混乱防止）
    localStorage.removeItem(KEY_CATEGORY);
    localStorage.removeItem(KEY_GOAL);
    localStorage.removeItem(KEY_DEADLINE);

    alert("DBに保存しました！");
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        読み込み中...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white shadow-lg rounded-2xl p-6 w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-center">目標を設定する</h1>

        <label className="block text-sm font-semibold mb-1">カテゴリー</label>
        <input
          className="w-full border rounded-lg p-3 mb-4"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="例：運動 / 勉強 / 早起き"
        />

        <label className="block text-sm font-semibold mb-1">目標</label>
        <input
          className="w-full border rounded-lg p-3 mb-4"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="例：筋トレ30回 / 英単語20個"
        />

        <label className="block text-sm font-semibold mb-1">毎日の締切</label>
        <input
          type="time"
          className="w-full border rounded-lg p-3 mb-6"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
        />

        <button
          onClick={handleSave}
          className="w-full py-3 rounded-lg bg-blue-500 text-white shadow hover:shadow-lg active:scale-95 transition"
        >
          保存する（DB）
        </button>

        <a href="/" className="block text-center mt-6 text-blue-600 underline">
          ← 戻る
        </a>
      </div>
    </div>
  );
}
