"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function ProfilePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      setUserId(user.id);

      const { data } = await supabase
        .from("profiles")
        .select("nickname, icon_url")
        .eq("user_id", user.id)
        .maybeSingle();

      setNickname(data?.nickname ?? "");
      setIconUrl(data?.icon_url ?? null);
      setLoading(false);
    };

    load();
  }, []);

  const handleSave = async () => {
    if (!userId) return;

    setSaving(true);

    let nextIconUrl = iconUrl;

    if (file) {
      const fileExt = file.name.split(".").pop() ?? "png";
      const filePath = `${userId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file);

      if (uploadError) {
        setSaving(false);
        alert(uploadError.message);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      nextIconUrl = publicUrlData.publicUrl;
    }

    const { error } = await supabase.from("profiles").upsert({
      user_id: userId,
      nickname,
      icon_url: nextIconUrl,
      updated_at: new Date().toISOString(),
    });

    setSaving(false);

    if (error) {
      alert(error.message);
      return;
    }

    setIconUrl(nextIconUrl);
    setFile(null);
    alert("プロフィールを保存しました");
  };

  return (
    <main className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-md mx-auto bg-white shadow-lg rounded-2xl p-6">
        <a
          href="/"
          className="inline-block mb-4 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-50"
        >
          ← ホームに戻る
        </a>

        <h1 className="text-2xl font-bold text-gray-900 mb-6">プロフィール</h1>

        {loading ? (
          <p className="text-sm text-gray-500">読み込み中...</p>
        ) : !userId ? (
          <p className="text-sm text-gray-500">
            プロフィールを編集するにはログインしてください
          </p>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              {iconUrl ? (
                <img
                  src={iconUrl}
                  alt="icon"
                  className="h-16 w-16 rounded-full object-cover border border-gray-200"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 text-xl font-semibold text-gray-700">
                  {(nickname || "U").slice(0, 1)}
                </div>
              )}

              <div className="text-sm text-gray-500">
                アイコンはグループ画面にも表示されます
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ニックネーム
              </label>
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="表示名を入力"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none"
              />
            </div>

            <div>
              <label className="block">
                <span className="block text-sm font-medium text-gray-700 mb-2">
                  アイコン画像
                </span>

                <div className="w-full rounded-xl border border-gray-300 bg-white py-3 text-center text-gray-700 cursor-pointer hover:bg-gray-50 transition">
                  {file ? `${file.name} を選択中` : "画像を選択する"}
                </div>

                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] ?? null;
                    setFile(selected);
                  }}
                />
              </label>
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full rounded-xl bg-blue-500 py-3 text-white font-semibold transition hover:bg-blue-600 disabled:bg-gray-300"
            >
              {saving ? "保存中..." : "保存する"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}