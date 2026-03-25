"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const sendMagicLink = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: "http://localhost:3000" },
    });
    setLoading(false);

    if (error) return alert(error.message);
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white shadow-lg rounded-2xl p-6 w-full max-w-md">
        <h1 className="text-2xl font-bold mb-4 text-center">ログイン</h1>

        {sent ? (
          <p className="text-center text-gray-700">
            メールを送信しました。届いたリンクを開いてログインしてね。
          </p>
        ) : (
          <>
            <label className="block text-sm font-semibold mb-1">メールアドレス</label>
            <input
              className="w-full border rounded-lg p-3 mb-4"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <button
              onClick={sendMagicLink}
              disabled={!email || loading}
              className="w-full py-3 rounded-lg bg-blue-500 text-white shadow hover:shadow-lg active:scale-95 transition disabled:opacity-50"
            >
              {loading ? "送信中..." : "マジックリンクを送る"}
            </button>
          </>
        )}

        <a href="/" className="block text-center mt-6 text-blue-600 underline">
          ← 戻る
        </a>
      </div>
    </div>
  );
}
