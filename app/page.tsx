"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

// 端末ローカル日付で YYYY-MM-DD を作る
function localDayKey(d: Date) {
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${y}-${m}-${day}`;
}

function parseTimeToCutoff(deadlineHHMM: string) {
  const [h, m] = deadlineHHMM.split(":").map((v) => Number(v));
  const cutoff = new Date();
  cutoff.setHours(
    Number.isFinite(h) ? h : 23,
    Number.isFinite(m) ? m : 0,
    0,
    0
  );
  return cutoff;
}

// 今日から遡って連続日数を計算
function calcStreak(doneDays: Set<string>) {
  let streak = 0;
  const cur = new Date();

  while (true) {
    const key = localDayKey(cur);
    if (!doneDays.has(key)) break;
    streak += 1;
    cur.setDate(cur.getDate() - 1);
  }

  return streak;
}

export default function Home() {
  // Auth
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Goal（DB）
  const [category, setCategory] = useState("");
  const [goal, setGoal] = useState("");
  const [deadline, setDeadline] = useState("23:00");

  // Checkin（DB）
  const [done, setDone] = useState(false);
  const [loadingDone, setLoadingDone] = useState(false);

  // Streak（DBから計算）
  const [streak, setStreak] = useState(0);
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);

  const todayDay = useMemo(() => localDayKey(new Date()), []);

  const upsertProfile = async () => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return;

    await supabase.from("profiles").upsert({
      user_id: user.id,
      email: user.email,
      updated_at: new Date().toISOString(),
    });
  };

  const fetchGoalFromDB = async (uid: string) => {
    const { data: row, error } = await supabase
      .from("goals")
      .select("category, goal, deadline")
      .eq("user_id", uid)
      .maybeSingle();

    if (error) {
      console.error("goals fetch error:", error);
      return;
    }

    setCategory(row?.category ?? "");
    setGoal(row?.goal ?? "");
    setDeadline(row?.deadline ?? "23:00");
  };

  const fetchTodayDoneFromDB = async (uid: string) => {
    setLoadingDone(true);
    const { data: row, error } = await supabase
      .from("checkins")
      .select("done")
      .eq("user_id", uid)
      .eq("day", todayDay)
      .maybeSingle();
    setLoadingDone(false);

    if (error) {
      console.error("checkins fetch error:", error);
      setDone(false);
      return;
    }

    setDone(Boolean(row?.done));
  };

  const fetchStreakFromDB = async (uid: string) => {
    // 直近120日だけ取る（余裕を見て少し多め）
    const from = new Date();
    from.setDate(from.getDate() - 120);
    const fromKey = localDayKey(from);

    const { data, error } = await supabase
      .from("checkins")
      .select("day")
      .eq("user_id", uid)
      .gte("day", fromKey);

    if (error) {
      console.error("streak fetch error:", error);
      setStreak(0);
      return;
    }

    const set = new Set<string>((data ?? []).map((r) => String(r.day)));
    setStreak(calcStreak(set));
  };

  // 締切を過ぎたか
  const isPastCutoff = () => {
    const cutoff = parseTimeToCutoff(deadline);
    return new Date() > cutoff;
  };

  useEffect(() => {
    // Auth初期
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      setUserEmail(user?.email ?? null);
      setUserId(user?.id ?? null);

      if (user) {
        await upsertProfile();
        await fetchGoalFromDB(user.id);
        await fetchTodayDoneFromDB(user.id);
        await fetchStreakFromDB(user.id);

        const { data: profile } = await supabase
          .from("profiles")
          .select("icon_url")
          .eq("user_id", user.id)
          .maybeSingle();

        setIconUrl(profile?.icon_url ?? null);

        const { data: member } = await supabase
          .from("group_members")
          .select("group_id")
          .eq("user_id", user.id)
          .maybeSingle();

        setGroupId(member?.group_id ?? null);
      } else {
        setCategory("");
        setGoal("");
        setDeadline("23:00");
        setDone(false);
        setStreak(0);
      }
    });

    // Auth変化
    const { data: sub } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const user = session?.user ?? null;
        setUserEmail(user?.email ?? null);
        setUserId(user?.id ?? null);

        if (user) {
          await upsertProfile();
          await fetchGoalFromDB(user.id);
          await fetchTodayDoneFromDB(user.id);
          await fetchStreakFromDB(user.id);

          const { data: profile } = await supabase
            .from("profiles")
            .select("icon_url")
            .eq("user_id", user.id)
            .maybeSingle();

          setIconUrl(profile?.icon_url ?? null);

          const { data: member } = await supabase
            .from("group_members")
            .select("group_id")
            .eq("user_id", user.id)
            .maybeSingle();

          setGroupId(member?.group_id ?? null);
        } else {
          setCategory("");
          setGoal("");
          setDeadline("23:00");
          setDone(false);
          setStreak(0);
        }
      }
    );

    return () => {
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClick = async () => {
    if (!userId) {
      alert("同期するにはログインしてください");
      return;
    }
    if (done) return;

    if (isPastCutoff()) {
      alert("締切を過ぎています。明日また押せます。");
      return;
    }

    setLoadingDone(true);
    const { error } = await supabase.from("checkins").upsert({
      user_id: userId,
      day: todayDay, // YYYY-MM-DD
      done: true,
      done_at: new Date().toISOString(),
    });
    setLoadingDone(false);

    if (error) {
      alert(error.message);
      return;
    }

    setDone(true);

    // ✅ DBから再計算してstreakを確定させる
    await fetchStreakFromDB(userId);

    alert("今日の目標を達成しました！（同期済み）");
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };


  const buttonDisabled =
  !userId || !goal || loadingDone || done || isPastCutoff();

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      {/* 上部バー */}
      <div className="max-w-md mx-auto flex items-center justify-between mb-4">
        <div className="text-sm text-gray-600">
          {userEmail ? (
            <>
              ログイン中：<span className="font-semibold">{userEmail}</span>
            </>
          ) : (
            <>未ログイン</>
          )}
        </div>

        <div className="flex items-center gap-4 text-sm">
          {userEmail ? (
            <>
              <a href="/profile" className="text-blue-600 underline">
                プロフィール
              </a>

              <button onClick={logout} className="text-gray-700 underline">
                ログアウト
              </button>
            </>
          ) : (
            <a href="/login" className="text-blue-600 underline">
              ログイン
            </a>
          )}
        </div>

      </div>

      {/* カード */}
      <div className="max-w-md mx-auto bg-white shadow-lg rounded-2xl p-6 text-center">

        <div className="flex items-center justify-center gap-3 mb-4">
        <h1 className="text-3xl font-bold text-gray-900">
          Habit Goat 🐐
        </h1>

        {iconUrl ? (
          <img
            src={iconUrl}
            alt="icon"
            className="h-10 w-10 rounded-full object-cover border border-gray-200"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-200 text-sm font-semibold text-gray-700">
            U
          </div>
        )}
      </div>


        <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-800 shadow-sm">
          
          <p>
            今日の状態: <span className="font-semibold">{done ? "達成済み" : "未達成"}</span>
          </p>
          <p>
            連続達成日数: <span className="font-semibold">{streak}日</span>
          </p>
          <p>
            締切: <span className="font-semibold">{deadline}</span>
          </p>
        </div>

        <div className="mb-4">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">今日の目標</h2>

          {!userId ? (
            <p className="text-gray-500">目標を同期するにはログインしてください</p>
          ) : goal ? (
            <>
              {category && (
                <p className="text-sm text-gray-500 mb-1">
                  【カテゴリー】{category}
                </p>
              )}
              <p className="text-gray-800 font-medium">{goal}</p>
            </>
          ) : (
            <p className="text-gray-500">※ まだ目標が設定されていません</p>
          )}
        </div>

        <button
          onClick={handleClick}
          disabled={buttonDisabled}
          className={`w-full py-4 rounded-xl text-lg font-semibold transition
            ${
              done
                ? "bg-green-400 text-white"
                : buttonDisabled
                ? "bg-gray-300 text-gray-500"
                : "bg-blue-500 hover:bg-blue-600 text-white"
            }
          `}
        >
          {done
            ? "今日は達成済み！"
            : isPastCutoff()
            ? "締切後です"
            : "達成する"}
        </button>


        <div className="mt-6 space-y-3">
          <a
            href="/goal"
            className="block w-full rounded-xl border border-gray-300 bg-white py-3 text-center font-medium text-gray-700 transition hover:bg-gray-50"
          >
            目標を変更する
          </a>

          <a
            href={groupId ? `/groups/${groupId}` : "#"}
            className="block w-full rounded-xl border border-gray-300 bg-white py-3 text-center font-medium text-gray-700 transition hover:bg-gray-50"
          >
            グループを見る
          </a>
        </div>

      </div>
    </div>
  );
}
