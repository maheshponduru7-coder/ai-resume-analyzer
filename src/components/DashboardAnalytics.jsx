import { useState, useEffect, useMemo, useCallback } from "react";

export default function DashboardAnalytics({
  apiBaseUrl,
  token,
  currentUser,
  isAuthenticated,
  resumeHistory,
  onOpenAuthModal,
  onDeleteResume,
}) {
  const [serverAnalytics, setServerAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const refreshAnalytics = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setFetchError("");
    try {
      const response = await fetch(`${apiBaseUrl}/api/resume/analytics`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setServerAnalytics(data);
      } else {
        throw new Error("Failed to load analytics");
      }
    } catch {
      setFetchError("Unable to reach analytics server. Displaying local data.");
    } finally {
      setIsLoading(false);
    }
  }, [apiBaseUrl, token]);

  useEffect(() => {
    let ignore = false;
    if (isAuthenticated && token) {
      fetch(`${apiBaseUrl}/api/resume/analytics`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!ignore && data) {
            setServerAnalytics(data);
          }
        })
        .catch(() => {});
    }
    return () => {
      ignore = true;
    };
  }, [apiBaseUrl, token, isAuthenticated]);

  // Compute metrics from resumeHistory directly during render
  const derivedStats = useMemo(() => {
    if (!resumeHistory || resumeHistory.length === 0) {
      return null;
    }

    const scored = resumeHistory.filter((r) => r.atsScore != null && r.atsScore > 0);
    const matched = resumeHistory.filter((r) => r.matchPercentage != null && r.matchPercentage > 0);

    const totalResumesAnalyzed = resumeHistory.length;
    const latestAtsScore = scored.length > 0 ? scored[0].atsScore : null;
    const averageAtsScore =
      scored.length > 0
        ? Math.round(scored.reduce((acc, curr) => acc + curr.atsScore, 0) / scored.length)
        : null;
    const bestMatchPercentage =
      matched.length > 0
        ? Math.max(...matched.map((r) => r.matchPercentage))
        : 0;

    const scoreTrends = resumeHistory
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        resumeName: r.resumeName,
        atsScore: r.atsScore,
        matchPercentage: r.matchPercentage,
        createdAt: r.createdAt,
      }));

    return {
      totalResumesAnalyzed,
      latestAtsScore,
      averageAtsScore,
      bestMatchPercentage,
      scoreTrends,
      recentActivity: resumeHistory.slice(0, 8),
    };
  }, [resumeHistory]);

  const analyticsData = serverAnalytics || derivedStats;

  const getScoreTheme = (score) => {
    if (score == null) {
      return {
        text: "text-slate-400",
        border: "border-slate-800",
        bg: "bg-slate-900/60",
        progress: "bg-slate-600",
      };
    }
    if (score >= 80) {
      return {
        text: "text-emerald-400",
        border: "border-emerald-500/30",
        bg: "bg-emerald-950/20",
        progress: "bg-emerald-500",
      };
    }
    if (score >= 65) {
      return {
        text: "text-blue-400",
        border: "border-blue-500/30",
        bg: "bg-blue-950/20",
        progress: "bg-blue-500",
      };
    }
    if (score >= 50) {
      return {
        text: "text-amber-400",
        border: "border-amber-500/30",
        bg: "bg-amber-950/20",
        progress: "bg-amber-500",
      };
    }
    return {
      text: "text-rose-400",
      border: "border-rose-500/30",
      bg: "bg-rose-950/20",
      progress: "bg-rose-500",
    };
  };

  // Logged-out state
  if (!isAuthenticated) {
    return (
      <section id="analytics-section" className="mx-auto mt-14 max-w-6xl px-6">
        <div className="rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 p-8 sm:p-12 text-center backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-950/80 text-blue-400 mb-4 border border-blue-500/30 shadow-lg shadow-blue-950/40">
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight sm:text-3xl">Candidate Dashboard & Analytics</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-slate-400 leading-relaxed">
            Sign in to track your personal ATS compatibility progression, job description match benchmarks, score evolution trends, and private resume history.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer active:scale-[0.98]"
            >
              <span>Sign In to View Your Analytics</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const totalResumes = analyticsData?.totalResumesAnalyzed ?? resumeHistory.length;
  const latestAts = analyticsData?.latestAtsScore;
  const averageAts = analyticsData?.averageAtsScore;
  const bestMatch = analyticsData?.bestMatchPercentage ?? 0;
  const scoreTrends = analyticsData?.scoreTrends || [];
  const recentActivity = analyticsData?.recentActivity || resumeHistory.slice(0, 8);

  const latestTheme = getScoreTheme(latestAts);
  const avgTheme = getScoreTheme(averageAts);
  const bestMatchTheme = getScoreTheme(bestMatch);

  return (
    <section id="analytics-section" className="mx-auto mt-14 max-w-6xl px-6">
      <div className="rounded-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl shadow-black/40 sm:p-8 backdrop-blur-xl">
        {/* Header bar */}
        <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/80 text-blue-400 border border-blue-500/30">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Analytics Dashboard
              </h2>
              <span className="rounded-full bg-blue-950 px-3 py-0.5 text-xs font-semibold text-blue-300 border border-blue-500/40">
                @{currentUser?.username}
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Personalized resume performance metrics, ATS score trends, and job alignment tracking.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={refreshAnalytics}
              disabled={isLoading}
              title="Refresh dashboard metrics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer active:scale-[0.98] disabled:opacity-50"
            >
              <svg className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>{isLoading ? "Refreshing..." : "Refresh"}</span>
            </button>
            <a
              href="#resume-upload"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer active:scale-[0.98]"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              <span>Upload Resume</span>
            </a>
          </div>
        </div>

        {fetchError && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-300">
            {fetchError}
          </div>
        )}

        {/* Empty state when user has 0 saved resumes */}
        {totalResumes === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-950/60 text-blue-400 mb-3 border border-blue-500/30">
              <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">No Resumes Analyzed Yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400 leading-relaxed">
              Upload your first PDF resume above to evaluate ATS compatibility, track your scores, and generate improvement suggestions.
            </p>
            <a
              href="#resume-upload"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 active:scale-[0.98]"
            >
              Upload Your First Resume
            </a>
          </div>
        ) : (
          <>
            {/* Top 4 KPI Analytics Cards */}
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Total Resumes */}
              <div className="rounded-2xl border border-blue-900/40 bg-blue-950/20 p-5 text-left transition hover:border-blue-700/50">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Total Resumes</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Total</span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-blue-400">{totalResumes}</span>
                  <span className="text-xs text-slate-400">analyzed</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  Saved in personal account
                </p>
              </div>

              {/* Latest ATS Score */}
              <div className={`rounded-2xl border ${latestTheme.border} ${latestTheme.bg} p-5 text-left transition hover:border-slate-600`}>
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Latest ATS Score</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Score</span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className={`text-3xl font-extrabold ${latestTheme.text}`}>
                    {latestAts != null ? latestAts : "-"}
                  </span>
                  <span className="text-xs text-slate-400">/ 100</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  {latestAts != null
                    ? latestAts >= 80
                      ? "Strong ATS compatibility"
                      : latestAts >= 65
                      ? "Good compatibility"
                      : "Needs section / keyword work"
                    : "Run ATS check to compute"}
                </p>
              </div>

              {/* Average ATS Score */}
              <div className={`rounded-2xl border ${avgTheme.border} ${avgTheme.bg} p-5 text-left transition hover:border-slate-600`}>
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Average ATS Score</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Average</span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className={`text-3xl font-extrabold ${avgTheme.text}`}>
                    {averageAts != null ? averageAts : "-"}
                  </span>
                  <span className="text-xs text-slate-400">/ 100</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  Across all uploaded versions
                </p>
              </div>

              {/* Best Job Match */}
              <div className={`rounded-2xl border ${bestMatchTheme.border} ${bestMatchTheme.bg} p-5 text-left transition hover:border-slate-600`}>
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Best Job Match</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Match</span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className={`text-3xl font-extrabold ${bestMatchTheme.text}`}>
                    {bestMatch > 0 ? `${bestMatch}%` : "-"}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  {bestMatch > 0 ? "Highest role alignment score" : "Compare against a job description"}
                </p>
              </div>
            </div>

            {/* ATS Score Trends Visual Progress Chart */}
            <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 text-left">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800/80 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    ATS Score & Alignment Trends
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Score progression across your analyzed resume versions (benchmark goal: 75+ points).
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400"></span> 80+ Strong
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-400"></span> 65–79 Good
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400"></span> &lt;65 Needs Work
                  </span>
                </div>
              </div>

              {/* Trend visual bars */}
              {scoreTrends.length > 0 ? (
                <div className="mt-6 space-y-4">
                  {scoreTrends.map((item, idx) => {
                    const score = item.atsScore ?? 0;
                    const match = item.matchPercentage ?? 0;
                    const hasAts = item.atsScore != null;
                    const theme = getScoreTheme(item.atsScore);

                    return (
                      <div key={item.id || idx} className="rounded-xl bg-slate-950/60 border border-slate-800/60 p-3.5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs mb-2">
                          <span className="font-semibold text-slate-200 truncate max-w-xs">
                            {item.resumeName || `Resume #${idx + 1}`}
                          </span>
                          <div className="flex items-center gap-3">
                            {hasAts ? (
                              <span className={`font-bold ${theme.text}`}>
                                ATS: {score}/100
                              </span>
                            ) : (
                              <span className="text-slate-500 italic">ATS: Not evaluated yet</span>
                            )}
                            {match > 0 && (
                              <span className="text-violet-400 font-medium">
                                Job Match: {match}%
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Progress track */}
                        <div className="relative h-2.5 w-full rounded-full bg-slate-800/80 overflow-hidden">
                          {/* 75-point benchmark vertical line */}
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-slate-600/80 z-10"
                            style={{ left: "75%" }}
                            title="75 pts: Interview benchmark"
                          />
                          {hasAts && (
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                score >= 80
                                  ? "bg-gradient-to-r from-emerald-600 to-emerald-400"
                                  : score >= 65
                                  ? "bg-gradient-to-r from-blue-600 to-blue-400"
                                  : score >= 50
                                  ? "bg-gradient-to-r from-amber-600 to-amber-400"
                                  : "bg-gradient-to-r from-rose-600 to-rose-400"
                              }`}
                              style={{ width: `${Math.min(100, Math.max(5, score))}%` }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 text-xs text-slate-400 italic">
                  Run ATS Checker on your resumes to view score trends over time.
                </p>
              )}
            </div>

            {/* Recent Activity List */}
            <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 text-left">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Recent Resume Analysis Activity
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Your latest uploaded and audited resumes.
                  </p>
                </div>
                <span className="text-xs text-slate-400">
                  Showing latest {recentActivity.length} of {totalResumes}
                </span>
              </div>

              <div className="mt-4 divide-y divide-slate-800/60">
                {recentActivity.map((r) => {
                  const skills = (r.skills || "")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const atsScore = r.atsScore;
                  const match = r.matchPercentage;
                  const theme = getScoreTheme(atsScore);

                  return (
                    <div
                      key={r.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-900/80 px-2 rounded-xl transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-white text-sm truncate">
                            {r.resumeName}
                          </p>
                          {atsScore != null && (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${theme.bg} ${theme.text} border ${theme.border}`}>
                              ATS: {atsScore}
                            </span>
                          )}
                          {match != null && match > 0 && (
                            <span className="rounded-full bg-violet-950/60 px-2.5 py-0.5 text-xs font-semibold text-violet-300 border border-violet-500/30">
                              Match: {match}%
                            </span>
                          )}
                        </div>

                        {skills.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {skills.slice(0, 5).map((skill) => (
                              <span
                                key={skill}
                                className="rounded-md bg-slate-800/90 border border-slate-700/60 px-2 py-0.5 text-[11px] text-slate-300"
                              >
                                {skill}
                              </span>
                            ))}
                            {skills.length > 5 && (
                              <span className="text-[11px] text-slate-500 self-center">
                                +{skills.length - 5} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {onDeleteResume && (
                          <button
                            type="button"
                            onClick={() => onDeleteResume(r.id)}
                            className="rounded-lg border border-rose-500/30 bg-rose-950/20 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-900/40 hover:text-white transition cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
