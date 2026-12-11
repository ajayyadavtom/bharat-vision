"use client";

import { useMemo } from "react";
import { Trophy, Medal, Crown, ArrowLeft, Star, Leaf, ShieldAlert, Gift } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAppStore } from "@/lib/store";
import { notify } from "@/components/AppFeedback";

interface LeaderboardUser {
  rank: number;
  name: string;
  points: number;
  isCurrentUser?: boolean;
}

export default function LeaderboardScreen() {
  const router = useRouter();
  const { userName, karmaPoints, addKarma, addActivePass } = useAppStore();

  const leaderboard = useMemo<LeaderboardUser[]>(() => {
    const mockData: LeaderboardUser[] = [
      { rank: 1, name: "Aditi S.", points: 2450 },
      { rank: 2, name: "Rahul K.", points: 2120 },
      { rank: 3, name: "Priya V.", points: 1890 },
      { rank: 4, name: "Karthik N.", points: 1540 },
    ];

    const displayName = !userName || userName.toLowerCase() === "guest" ? "Commuter" : userName;
    const currentUser = { rank: 0, name: displayName, points: karmaPoints, isCurrentUser: true };

    return [...mockData, currentUser]
      .sort((a, b) => b.points - a.points)
      .map((user, index) => ({ ...user, rank: index + 1 }));
  }, [userName, karmaPoints]);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown size={20} className="text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]" />;
      case 2:
        return <Medal size={20} className="text-slate-500 dark:text-slate-300" />;
      case 3:
        return <Medal size={20} className="text-amber-700" />;
      default:
        return <span className="font-bold text-slate-500 w-5 text-center">{rank}</span>;
    }
  };

  const calculateLevel = (points: number) => {
    if (points >= 2000)
      return {
        tier: "Platinum",
        color: "text-indigo-700 dark:text-indigo-300",
        border: "border-indigo-300 dark:border-indigo-500/50",
        bg: "bg-indigo-50 dark:bg-indigo-950/30",
      };
    if (points >= 1000)
      return {
        tier: "Gold",
        color: "text-amber-700 dark:text-amber-300",
        border: "border-amber-300 dark:border-amber-500/50",
        bg: "bg-amber-50 dark:bg-amber-950/30",
      };
    if (points >= 500)
      return {
        tier: "Silver",
        color: "text-slate-700 dark:text-slate-200",
        border: "border-slate-300 dark:border-slate-600",
        bg: "bg-slate-100 dark:bg-slate-800/60",
      };
    return {
      tier: "Bronze",
      color: "text-amber-800 dark:text-amber-400",
      border: "border-amber-300 dark:border-amber-800/60",
      bg: "bg-amber-50 dark:bg-amber-950/20",
    };
  };

  const handleRedeemPass = () => {
    if (karmaPoints < 500) {
      notify.warning(
        `You need ${500 - karmaPoints} more Karma points to unlock a free 1-Day Transit Pass.`,
        "Keep Commuting!"
      );
      return;
    }

    addKarma(-500);
    const now = Date.now();
    const passId = `KARMA-PASS-${Math.floor(100000 + Math.random() * 900000)}`;
    addActivePass({
      id: passId,
      name: "Karma Reward 1-Day Pass",
      type: "Daily Pass",
      price: 0,
      network: "BMTC Bangalore Transit",
      boundDeviceId: "DEVICE-ACTIVE",
      expiry: now + 24 * 3600 * 1000,
      lastMigratedAt: null,
      qrPayload: `BV-KARMA-PASS:${passId}:${now}`,
    });
    notify.success("500 Karma redeemed! Your 1-Day Transit Pass is active.", "Reward Unlocked");
    router.push("/pass");
  };

  const userLevel = calculateLevel(karmaPoints);

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-36 md:pb-8 bg-slate-50 dark:bg-slate-950 px-4 md:px-10 xl:px-14 pt-8 md:pt-6 md:max-w-4xl lg:max-w-5xl md:mx-auto md:w-full [&>*]:shrink-0">
      {/* Navigation Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/profile"
          className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs"
          aria-label="Back to Profile"
        >
          <ArrowLeft size={18} className="text-slate-700 dark:text-slate-200" />
        </Link>
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">Civic Leaderboard</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Namma Bengaluru Commuter Ranks</p>
        </div>
      </div>

      {/* Current User Status Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`p-6 rounded-3xl border shadow-sm mb-8 relative overflow-hidden ${userLevel.bg} ${userLevel.border}`}
      >
        <div className="relative z-10 flex justify-between items-center">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-slate-600 dark:text-slate-300 font-bold mb-1 flex items-center gap-1">
              <Star size={12} className={userLevel.color} /> Current Status
            </p>
            <h3 className="text-3xl font-black text-slate-900 dark:text-white">
              {karmaPoints}{" "}
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">pts</span>
            </h3>
            <span
              className={`inline-block mt-2 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${userLevel.color} ${userLevel.border}`}
            >
              {userLevel.tier} Commuter
            </span>
          </div>

          <div className="w-16 h-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center shadow-xs">
            <Trophy size={32} className={userLevel.color} />
          </div>
        </div>
      </motion.div>

      {/* Top 5 Leaderboard List */}
      <h3 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
        Top Commuters This Week
      </h3>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-2 mb-8 shadow-sm flex flex-col gap-1">
        {leaderboard.slice(0, 5).map((user, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.08 }}
            className={`flex items-center justify-between p-3 rounded-2xl transition-all ${
              user.isCurrentUser
                ? "bg-emerald-500/15 border border-emerald-500/50 shadow-xs"
                : "bg-transparent border border-transparent"
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="w-8 flex justify-center">{getRankIcon(user.rank)}</div>
              <div>
                <p
                  className={`text-sm font-bold ${
                    user.isCurrentUser
                      ? "text-emerald-700 dark:text-emerald-300 font-black"
                      : "text-slate-900 dark:text-white"
                  }`}
                >
                  {user.name} {user.isCurrentUser && "(You)"}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-black text-slate-900 dark:text-slate-200">{user.points} pts</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Ways to Earn & Redeem */}
      <h3 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
        Earn & Redeem
      </h3>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col gap-2 shadow-xs">
          <div className="bg-emerald-100 dark:bg-emerald-900/30 w-8 h-8 rounded-lg flex items-center justify-center mb-1">
            <Leaf size={16} className="text-emerald-700 dark:text-emerald-400" />
          </div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">Green Transit</h4>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
            Earn +5 pts for choosing multi-modal bus or metro routes over private cabs.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col gap-2 shadow-xs">
          <div className="bg-red-100 dark:bg-red-900/30 w-8 h-8 rounded-lg flex items-center justify-center mb-1">
            <ShieldAlert size={16} className="text-red-700 dark:text-red-400" />
          </div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">SafeKeep Intel</h4>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
            Earn +15 pts for reporting accurate hazards and crowd surges.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleRedeemPass}
        className={`w-full mt-5 font-black py-4 rounded-2xl text-xs shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer ${
          karmaPoints >= 500
            ? "bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950"
            : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700"
        }`}
      >
        <Gift size={18} />
        <span>
          {karmaPoints >= 500
            ? "Redeem 500 Pts for 1-Day Pass"
            : `Redeem 1-Day Pass (${karmaPoints}/500 Pts)`}
        </span>
      </button>
    </div>
  );
}
