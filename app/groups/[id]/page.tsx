import CopyInviteButton from "./CopyInviteButton";
import { createClient } from "@supabase/supabase-js";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function GroupDetailPage({ params }: Props) {
  const { id } = await params;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: group } = await supabase
    .from("groups")
    .select("id, name, cutoff_time, invite_code")
    .eq("id", id)
    .single();

  const now = new Date();

  const [hours, minutes] = (group?.cutoff_time ?? "21:00")
    .split(":")
    .map(Number);

  const todayCutoff = new Date();
  todayCutoff.setHours(hours, minutes, 0, 0);

  const isAfterCutoff = now >= todayCutoff;

  const { data: members } = await supabase
    .from("group_members")
    .select("user_id, role")
    .eq("group_id", id);

  const userIds = (members ?? []).map((member) => member.user_id);

  const today = new Date().toISOString().slice(0, 10);

  const { data: checkins } = await supabase
    .from("checkins")
    .select("user_id, done, day")
    .in("user_id", userIds)
    .eq("day", today)
    .eq("done", true);

  const doneUserIds = new Set(
    (checkins ?? []).map((checkin) => checkin.user_id)
  );
  const myUserId = userIds[0]; // 仮（あとでちゃんとログインユーザーにする）
const isDone = doneUserIds.has(myUserId);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("user_id, nickname, email, icon_url")
    .in("user_id", userIds);

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [profile.user_id, profile])
  );

  if (!group) {
    return (
      <main className="mx-auto max-w-md p-6">
        <p>グループが見つかりません</p>
      </main>
    );
  }

  return (
  <main className="min-h-screen bg-gray-100 p-4">
    <div className="max-w-md mx-auto bg-white shadow-lg rounded-2xl p-6">
      <a
        href="/"
        className="inline-block mb-4 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-50"
      >
        ← ホームに戻る
      </a>
      <h1 className="text-3xl font-bold mb-4 text-center text-gray-900">{group.name}</h1>

      <h1 className="text-3xl font-bold mb-4 text-center">
      </h1>

      <div className="mt-4 mb-6 text-center">
        <p className="text-sm text-gray-600 mb-2">
          招待リンク
        </p>

        <CopyInviteButton inviteCode={group.invite_code} />
        <p className="mt-2 text-xs text-gray-500 break-all">
          /join/{group.invite_code}
        </p>
      </div>

      <div className="mb-6 rounded-xl bg-gray-50 p-4 text-sm text-gray-700 text-center">
        <p>
          締切時刻: <span className="font-semibold">{group.cutoff_time}</span>
        </p>
        <p>
          いまの状態:{" "}
          <span className="font-semibold">
            {isAfterCutoff ? "締切後" : "締切前"}
          </span>
        </p>
      </div>

      <div className="mt-6">
        <h2 className="mb-3 text-xl font-semibold text-gray-900">メンバー</h2>

        <ul className="space-y-3">
          {(members ?? []).map((member) => {
            const profile = profileMap.get(member.user_id);

            return (
              <li
                key={member.user_id}
                className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 shadow-sm"
              >


                <div className="flex items-center gap-3">
                  {profile?.icon_url ? (
                    <img
                      src={profile.icon_url}
                      alt={profile?.nickname || "icon"}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-200 text-sm font-semibold text-gray-700">
                      {(profile?.nickname || "U").slice(0, 1)}
                    </div>
                  )}

                  <div>
                    <div className="font-medium text-gray-900">
                      {profile?.nickname || "未設定ユーザー"}
                    </div>
                    <div className="text-sm text-gray-500">{member.role}</div>
                  </div>
                </div>

              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-xl font-semibold text-gray-900">今日の達成者</h2>

        {!isAfterCutoff && (
          <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
            いまは締切前です。達成者数: {doneUserIds.size}
          </p>
        )}

        {isAfterCutoff && (
          <>
            <ul className="space-y-3">
              {(members ?? [])
                .filter((member) => doneUserIds.has(member.user_id))
                .map((member) => {
                  const profile = profileMap.get(member.user_id);

                  return (
                    <li
                      key={member.user_id}
                      className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm"
                    >
                      <div>名前: {profile?.nickname || member.user_id}</div>
                    </li>
                  );
                })}
            </ul>

            {doneUserIds.size === 0 && (
              <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
                今日はまだ誰も達成していません
              </p>
            )}
          </>
        )}
      </div>
    </div>
  </main>
);
}