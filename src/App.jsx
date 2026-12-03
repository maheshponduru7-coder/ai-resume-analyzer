import { useEffect, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import AuthModal from "./components/AuthModal";
import AtsScoreCard from "./components/AtsScoreCard";
import ResumeSuggestionsCard from "./components/ResumeSuggestionsCard";
import JobRecommendationsSection from "./components/JobRecommendationsSection";
import SkillGapAnalyzerSection from "./components/SkillGapAnalyzerSection";
import ResumeCompareSection from "./components/ResumeCompareSection";
import ResumeBuilderSection from "./components/ResumeBuilderSection";
import DashboardAnalytics from "./components/DashboardAnalytics";
import { generatePdfReport } from "./utils/pdfReportGenerator";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8080").replace(/\/$/, "");

function App() {

  const [file, setFile] = useState(null);

  const [resumeText, setResumeText] = useState("");

  const [jobDescription, setJobDescription] = useState("");

  const [resumeSkills, setResumeSkills] = useState([]);

  const [jobSkills, setJobSkills] = useState([]);

  const [matchingSkills, setMatchingSkills] = useState([]);

  const [missingSkills, setMissingSkills] = useState([]);

  const [matchPercentage, setMatchPercentage] = useState(0);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [backendMatchResult, setBackendMatchResult] = useState(null);

  const [resumeHistory, setResumeHistory] = useState([]);
  const [saveStatus, setSaveStatus] = useState("");
  const [resumeSearch, setResumeSearch] = useState("");
  const [selectedSkill, setSelectedSkill] = useState("All");

  const [atsResult, setAtsResult] = useState(null);
  const [isCheckingAts, setIsCheckingAts] = useState(false);
  const [atsError, setAtsError] = useState("");

  const [suggestionsData, setSuggestionsData] = useState(null);
  const [suggestionsError, setSuggestionsError] = useState("");

  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const savedToken = localStorage.getItem("token");
      const saved = localStorage.getItem("user");
      if (!savedToken || !saved) return null;
      const parsed = JSON.parse(saved);
      return parsed && parsed.username ? parsed : null;
    } catch {
      return null;
    }
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const isAuthenticated = Boolean(token && currentUser && currentUser.username);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setCurrentUser(null);
    setResumeHistory([]);
    setSaveStatus("You have been signed out.");
  };

  const handleAuthSuccess = (authData) => {
    setToken(authData.token);
    setCurrentUser(authData.user);
    getResumeHistory(authData.token);
    setSaveStatus(`Welcome, ${authData.user.username}!`);
  };

  const getResumeHistory = async (overrideToken) => {
    const activeToken = overrideToken || token || localStorage.getItem("token");
    if (!activeToken) {
      setResumeHistory([]);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/resume/history`, {
        headers: {
          Authorization: `Bearer ${activeToken}`,
        },
      });

      if (response.status === 401) {
        logout();
        return;
      }

      if (!response.ok) {
        throw new Error(`Loading resume history failed (${response.status})`);
      }

      const data = await response.json();
      const history = Array.isArray(data) ? data : [];
      setResumeHistory(history);
    } catch (error) {
      console.error("Failed to load resume history:", error);
    }
  };

  // Verify current session on mount
  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    if (savedToken) {
      fetch(`${API_BASE_URL}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${savedToken}`,
        },
      })
        .then((res) => {
          if (res.ok) return res.json();
          throw new Error("Invalid session");
        })
        .then((userData) => {
          setCurrentUser(userData);
          localStorage.setItem("user", JSON.stringify(userData));
          getResumeHistory(savedToken);
        })
        .catch(() => {
          logout();
        });
    }
  }, []);

  const deleteResume = async (resumeId) => {
    if (!window.confirm("Are you sure you want to delete this resume from your history?")) {
      return;
    }
    const activeToken = token || localStorage.getItem("token");
    if (!activeToken) {
      setIsAuthModalOpen(true);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/resume/${resumeId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${activeToken}`,
        },
      });

      if (response.ok) {
        setResumeHistory((prev) => prev.filter((r) => r.id !== resumeId));
        setSaveStatus("Resume removed from your history.");
      } else {
        const data = await response.json().catch(() => ({}));
        alert(data.message || "Failed to delete resume");
      }
    } catch (err) {
      console.error("Error deleting resume:", err);
      alert("Error deleting resume");
    }
  };

const allDetectedSkills = [...new Set(
  resumeHistory
    .flatMap((resume) => (resume.skills || "").split(","))
    .map((skill) => skill.trim())
    .filter(Boolean)
)].sort((a, b) => a.localeCompare(b));

const filteredResumes = resumeHistory.filter((resume) => {
  const name = (resume.resumeName || "").toLowerCase();
  const skills = (resume.skills || "")
    .split(",")
    .map((skill) => skill.trim());
  const matchesName = name.includes(resumeSearch.trim().toLowerCase());
  const matchesSkill = selectedSkill === "All" || skills.includes(selectedSkill);
  return matchesName && matchesSkill;
});

const matchResumeWithJob = async () => {

  if (!resumeText || !resumeText.trim()) {
  setSaveStatus("Please upload a readable PDF resume first.");
  return;
}

if (!jobDescription || !jobDescription.trim()) {
  setSaveStatus("Please enter a job description before matching.");
  return;
}

  try {

    const response = await fetch(
      `${API_BASE_URL}/api/resume/match`,
      {

        method: "POST",

        headers: {

          "Content-Type": "application/json",

        },

        body: JSON.stringify({

          resumeText: resumeText,

          jobDescription: jobDescription,

        }),

      }

    );

    const data = await response.json();

    console.log("Backend matching result:", data);

    setBackendMatchResult(data);

  } catch (error) {

    console.error("Matching failed:", error);

    alert("Backend matching failed");

  }

};

  const checkAtsScore = async (overrideText) => {
    const textToCheck = typeof overrideText === "string" ? overrideText : resumeText;
    if (!textToCheck || !textToCheck.trim()) {
      setAtsError("Please upload a PDF resume or build one in the Resume Builder first to evaluate its ATS compatibility.");
      setSaveStatus("Please upload or build a resume before checking ATS score.");
      return;
    }

    setIsCheckingAts(true);
    setAtsError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/resume/ats-check`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          resumeText: textToCheck,
          jobDescription: jobDescription || "",
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || `ATS check failed with status ${response.status}`);
      }

      const data = await response.json();
      setAtsResult(data);

      const activeToken = token || localStorage.getItem("token");
      if (activeToken && file) {
        fetch(`${API_BASE_URL}/api/resume/save`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            resumeName: file.name,
            skills: resumeSkills.join(", "),
            atsScore: data.score,
            matchPercentage: matchPercentage > 0 ? matchPercentage : null,
          }),
        })
          .then(() => getResumeHistory(activeToken))
          .catch(() => {});
      }

      setTimeout(() => {
        document.getElementById("ats-section")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (err) {
      console.error("ATS Check error:", err);
      setAtsError(err.message || "Failed to calculate ATS score. Please verify that the backend is running.");
    } finally {
      setIsCheckingAts(false);
    }
  };

  const handleCheckAtsFromBuilder = (builtAtsText) => {
    setResumeText(builtAtsText);
    analyzeResume(builtAtsText);
    checkAtsScore(builtAtsText);
  };

  // Extract text from PDF

  const extractTextFromPDF = async (file) => {

    const arrayBuffer = await file.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({

      data: arrayBuffer,

    }).promise;

    let text = "";

    for (let i = 1; i <= pdf.numPages; i++) {

      const page = await pdf.getPage(i);

      const content = await page.getTextContent();

      const pageText = content.items

        .map((item) => item.str)

        .join(" ");

      text += pageText + "\n";

    }

    return text;

  };

  // Analyze resume

  const analyzeResume = (text) => {

    const lines = text

      .split("\n")

      .map((line) => line.trim())

      .filter((line) => line !== "");

    const name = lines[0] || "Unknown";

    const skillList = [

      "Java",

      "Python",

      "C",

      "C++",

      "JavaScript",

      "HTML",

      "CSS",

      "React",

      "SQL",

      "MySQL",

      "Spring Boot",

      "Git",

      "GitHub",

      "Data Structures",

      "DSA",

    ];

    const skills = skillList.filter((skill) =>

      text.toLowerCase().includes(skill.toLowerCase())

    );

    const educationKeywords = [

      "B.Tech",

      "B.E",

      "Bachelor",

      "B.Sc",

      "M.Tech",

      "M.E",

      "M.Sc",

      "Master",

      "BCA",

      "MCA",

      "Computer Science",

      "Engineering",

    ];

    const education = educationKeywords.filter((item) =>

      text.toLowerCase().includes(item.toLowerCase())

    );

    const projectKeywords = [

      "project",

      "projects",

      "developed",

      "application",

      "website",

      "system",

    ];

    const projects = projectKeywords.filter((item) =>

      text.toLowerCase().includes(item.toLowerCase())

    );

    // Store resume skills

    setResumeSkills(skills);

    console.log("Name:", name);

    console.log("Skills:", skills);

    console.log("Education:", education);

    console.log("Projects:", projects);

    return {

      name,

      skills,

      education,

      projects,

      lines,

    };

  };

  const analyzeWithAI = async () => {
    if (!resumeText || !resumeText.trim()) {
      setSuggestionsError("Please upload a readable PDF resume first to generate improvement suggestions.");
      setSaveStatus("Please upload a PDF resume before generating suggestions.");
      return;
    }

    setIsAnalyzing(true);
    setSuggestionsError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/resume/suggestions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          resumeText: resumeText,
          jobDescription: jobDescription || "",
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || `Failed to generate suggestions (${response.status})`);
      }

      const data = await response.json();
      setSuggestionsData(data);

      setTimeout(() => {
        document.getElementById("ai-suggestions-section")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (err) {
      console.error("AI Suggestions error:", err);
      setSuggestionsError(err.message || "Failed to generate AI suggestions. Please verify the backend is running.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDownloadPdfReport = () => {
    if (!resumeText && !atsResult && !suggestionsData) {
      setSaveStatus("Please upload a PDF resume first before downloading the PDF report.");
      return;
    }
    generatePdfReport({
      file,
      atsResult,
      suggestionsData,
      matchingSkills,
      missingSkills,
      matchPercentage,
      jobSkills,
      jobDescription,
    });
  };

  // Analyze job description

  const analyzeJobDescription = (text) => {

  const skillList = [

    "Java",

    "Python",

    "C++",

    "C",

    "JavaScript",

    "HTML",

    "CSS",

    "React",

    "SQL",

    "MySQL",

    "Spring Boot",

    "Git",

    "GitHub",

    "Data Structures",

    "DSA",

  ];

  const lowerText = text.toLowerCase();

  // Detect skills from job description

  const detectedJobSkills = skillList.filter((skill) => {

    const lowerSkill = skill.toLowerCase();

    if (skill === "C") {

      return /\bc\b/.test(lowerText);

    }

    return lowerText.includes(lowerSkill);

  });

  // Find matching skills

  const matched = detectedJobSkills.filter((skill) =>

    resumeSkills.some(

      (resumeSkill) =>

        resumeSkill.toLowerCase() === skill.toLowerCase()

    )

  );

  // Find missing skills

  const missing = detectedJobSkills.filter(

    (skill) =>

      !resumeSkills.some(

        (resumeSkill) =>

          resumeSkill.toLowerCase() === skill.toLowerCase()

      )

  );

  // Calculate percentage

  let percentage = 0;

  if (detectedJobSkills.length > 0) {

    percentage = Math.round(

      (matched.length / detectedJobSkills.length) * 100

    );

  }

  // Update states

  setJobSkills(detectedJobSkills);

  setMatchingSkills(matched);

  setMissingSkills(missing);

  setMatchPercentage(percentage);

  const activeToken = token || localStorage.getItem("token");
  if (activeToken && file) {
    fetch(`${API_BASE_URL}/api/resume/save`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${activeToken}`,
      },
      body: JSON.stringify({
        resumeName: file.name,
        skills: resumeSkills.join(", "),
        atsScore: atsResult?.score || null,
        matchPercentage: percentage,
      }),
    })
      .then(() => getResumeHistory(activeToken))
      .catch(() => {});
  }

  // Debug information

  console.log("Job Skills:", detectedJobSkills);

  console.log("Resume Skills:", resumeSkills);

  console.log("Matching Skills:", matched);

  console.log("Missing Skills:", missing);

  console.log("Match Percentage:", percentage + "%");

};

  // Process uploaded or dropped resume file
  const processSelectedFile = async (selectedFile) => {
    if (!selectedFile) return;

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      setSaveStatus("Please select a PDF file.");
      return;
    }

    if (selectedFile.size === 0) {
      setSaveStatus("This file is empty. Please select another PDF.");
      return;
    }

    setFile(selectedFile);
    setAtsResult(null);
    setAtsError("");
    setSuggestionsData(null);
    setSuggestionsError("");
    setSaveStatus("Reading and saving your resume...");

    try {
      const text = await extractTextFromPDF(selectedFile);

      if (!text || !text.trim()) {
        setResumeText("");
        setResumeSkills([]);
        setSaveStatus(
          "We could not read any text from this PDF. Please try a text-based PDF resume."
        );
        return;
      }

      setResumeText(text);
      const analysis = analyzeResume(text);

      const activeToken = token || localStorage.getItem("token");

      if (activeToken) {
        const response = await fetch(`${API_BASE_URL}/api/resume/save`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            resumeName: selectedFile.name,
            skills: analysis.skills.join(", "),
            atsScore: atsResult?.score || null,
            matchPercentage: matchPercentage > 0 ? matchPercentage : null,
          }),
        });

        if (!response.ok) {
          throw new Error(`Saving resume failed (${response.status})`);
        }

        setSaveStatus("Resume analyzed and saved to your personal history!");
        await getResumeHistory(activeToken);
      } else {
        setSaveStatus("Resume analyzed! Sign in to save it to your personal history.");
      }
    } catch (error) {
      console.error("Resume processing or saving failed:", error);
      if (error instanceof TypeError) {
        setSaveStatus(
          "Cannot connect to the backend. Please check that it is running and try again."
        );
      } else {
        setSaveStatus(
          error.message ||
            "Unable to process this PDF. Please try another resume."
        );
      }
    }
  };

  const handleFileChange = async (event) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      await processSelectedFile(selectedFile);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processSelectedFile(e.dataTransfer.files[0]);
    }
  };


  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-blue-600 selection:text-white">
      {/* Modern SaaS Sticky Navbar */}
      <nav className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex items-center gap-6 lg:gap-8">
            <a href="#" className="flex items-center gap-2.5 font-extrabold text-lg sm:text-xl text-white tracking-tight group">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform duration-200">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
              <span>Resume<span className="text-blue-400">AI</span></span>
              <span className="hidden sm:inline-flex rounded-full bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-blue-400">
                Pro
              </span>
            </a>

            {/* Desktop Navigation Links */}
            <div className="hidden items-center gap-1 xl:gap-2 text-xs font-medium text-slate-300 md:flex">
              <a href="#analytics-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">Dashboard</a>
              <a href="#ats-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">ATS Checker</a>
              <a href="#job-description-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">Job Match</a>
              <a href="#ai-suggestions-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">Suggestions</a>
              <a href="#resume-builder-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">Builder</a>
              <a href="#job-recommendations-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">Recommendations</a>
              <a href="#skill-gap-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">Skill Gap</a>
              <a href="#compare-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">Compare</a>
              <a href="#history-section" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-slate-900 transition">History</a>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold text-white">{currentUser.username}</span>
                  <span className="rounded bg-blue-950 px-1.5 py-0.5 text-[10px] font-medium text-blue-400 uppercase">
                    {currentUser.role?.replace("ROLE_", "") || "USER"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer active:scale-[0.98]"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer active:scale-[0.98]"
              >
                Sign In / Sign Up
              </button>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Toggle navigation"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-800/80 bg-slate-950 px-4 py-4 space-y-1">
            {[
              { href: "#analytics-section", label: "Dashboard Analytics" },
              { href: "#ats-section", label: "ATS Checker" },
              { href: "#job-description-section", label: "Job Description Match" },
              { href: "#ai-suggestions-section", label: "AI Suggestions" },
              { href: "#resume-builder-section", label: "Resume Builder" },
              { href: "#job-recommendations-section", label: "Job Recommendations" },
              { href: "#skill-gap-section", label: "Skill Gap Analyzer" },
              { href: "#compare-section", label: "Version Comparison" },
              { href: "#history-section", label: "Resume History" },
              { href: "#features", label: "Features" },
              { href: "#about", label: "About" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-900 hover:text-white transition"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="relative px-4 sm:px-6 lg:px-8 pt-12 pb-16 text-center overflow-hidden">
        <div className="mx-auto max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-400 mb-6">
            AI-Powered Career Intelligence
          </div>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white">
            Make Your Resume{" "}
            <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-sky-400 bg-clip-text text-transparent">
              Job Ready
            </span>
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-400">
            Upload your resume, analyze ATS compatibility, compare requirements against target job descriptions, and generate rule-based suggestions to accelerate your career.
          </p>

          {/* Unified Resume Upload Workspace Card */}
          <div className="mx-auto mt-10 w-full max-w-3xl rounded-3xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 shadow-2xl shadow-black/50 backdrop-blur-xl text-left">
            <div className="border-b border-slate-800/80 pb-4 mb-6">
              <h3 className="text-lg font-bold text-white tracking-tight">Upload & Audit Workspace</h3>
              <p className="mt-1 text-xs text-slate-400">
                Upload your PDF resume to extract skills, evaluate ATS readiness, and generate role recommendations.
              </p>
            </div>

            {/* Interactive Drag & Drop Box */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all duration-200 ${
                isDragging
                  ? "border-blue-400 bg-blue-950/40 shadow-lg shadow-blue-500/20"
                  : "border-slate-700/80 bg-slate-950/40 hover:border-blue-500/50"
              }`}
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-950/60 text-blue-400 border border-blue-500/30 mb-3">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>

              <p className="text-sm font-semibold text-white">
                {file ? file.name : "Drag and drop your PDF resume here"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {file ? `${(file.size / 1024).toFixed(1)} KB PDF document` : "Supported format: PDF up to 10MB"}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <label
                  htmlFor="resume-upload"
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 active:scale-[0.98]"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                  </svg>
                  <span>{file ? "Change Resume" : "Browse Files"}</span>
                </label>

                {file && (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setResumeText("");
                      setResumeSkills([]);
                      setAtsResult(null);
                      setAtsError("");
                      setSuggestionsData(null);
                      setSuggestionsError("");
                      setSaveStatus("Resume removed.");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-950/20 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-rose-300 hover:bg-rose-900/30 hover:text-white transition cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>

              <input
                id="resume-upload"
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Status Alert Banner */}
            {saveStatus && (
              <div
                className={`mt-4 rounded-xl border p-3 text-xs flex items-center gap-2 ${
                  saveStatus.includes("saved") || saveStatus.includes("analyzed") || saveStatus.includes("Welcome")
                    ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                    : saveStatus.includes("could not") || saveStatus.includes("Please") || saveStatus.includes("Cannot")
                    ? "border-rose-500/40 bg-rose-950/30 text-rose-300"
                    : "border-blue-500/40 bg-blue-950/30 text-blue-300"
                }`}
                role="status"
              >
                <span>{saveStatus}</span>
              </div>
            )}

            {/* Standardized Quick Action Button Bar */}
            <div className="mt-6 flex flex-wrap items-center gap-3 pt-4 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => checkAtsScore()}
                disabled={isCheckingAts}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-emerald-950/30 transition hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                {isCheckingAts ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>Evaluating ATS...</span>
                  </>
                ) : (
                  <span>Check ATS Score</span>
                )}
              </button>

              <button
                type="button"
                onClick={matchResumeWithJob}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:from-blue-500 hover:to-indigo-500 active:scale-[0.98] cursor-pointer"
              >
                Match with Job
              </button>

              <button
                type="button"
                onClick={() => document.getElementById("resume-builder-section")?.scrollIntoView({ behavior: "smooth" })}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/40 px-4 py-2.5 text-xs sm:text-sm font-semibold text-indigo-300 transition hover:bg-indigo-900/60 hover:text-white active:scale-[0.98] cursor-pointer"
              >
                Resume Builder
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    setIsAuthModalOpen(true);
                  } else {
                    document.getElementById("history-section")?.scrollIntoView({ behavior: "smooth" });
                  }
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white active:scale-[0.98] cursor-pointer"
              >
                Resume History
              </button>
            </div>
          </div>

          {/* Backend Match Result */}
          {backendMatchResult && (
            <div className="mx-auto mt-8 w-full max-w-3xl rounded-3xl border border-slate-800 bg-slate-900/80 p-6 text-left shadow-xl backdrop-blur-xl sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-4 mb-6">
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Backend Match Result</h3>
                  <p className="mt-1 text-xs text-slate-400">Direct server-side keyword and capability alignment</p>
                </div>
                <div className="text-right">
                  <span className="text-3xl font-extrabold text-blue-400">{backendMatchResult.matchPercentage}%</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Match Score</span>
                </div>
              </div>

              <div className="mb-5">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Matching Skills ({backendMatchResult.matchingSkills?.length || 0})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {backendMatchResult.matchingSkills?.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-950/60 px-2.5 py-1 text-xs font-medium text-emerald-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
                  Missing Skills ({backendMatchResult.missingSkills?.length || 0})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {backendMatchResult.missingSkills?.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-rose-500/30 bg-rose-950/60 px-2.5 py-1 text-xs font-medium text-rose-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ATS Error Notice */}
          {atsError && (
            <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-center text-xs sm:text-sm text-rose-300">
              <p className="font-semibold">Notice: ATS Check</p>
              <p className="mt-1">{atsError}</p>
            </div>
          )}

          {/* Analysis Report Download Banner */}
          {Boolean(atsResult || suggestionsData || matchingSkills.length > 0) && (
            <div className="mx-auto mt-8 max-w-3xl flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-blue-500/40 bg-gradient-to-r from-blue-950/70 via-slate-900 to-indigo-950/70 p-5 shadow-2xl text-left backdrop-blur">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600/20 text-xs font-bold tracking-wider text-blue-400 border border-blue-500/30">PDF</div>
                <div>
                  <h3 className="text-base font-bold text-white sm:text-lg tracking-tight">
                    Comprehensive Analysis Report Ready
                  </h3>
                  <p className="text-xs text-slate-400">
                    Export ATS score, keyword alignment, section breakdown, and improvement tips as a printable PDF.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadPdfReport}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-blue-900/30 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer active:scale-[0.98]"
              >
                <span>Download PDF Report</span>
              </button>
            </div>
          )}

          {/* ATS Score Card */}
          <div className="mx-auto max-w-3xl">
            <AtsScoreCard
              atsResult={atsResult}
              isCheckingAts={isCheckingAts}
              onRecheck={checkAtsScore}
              onClose={() => setAtsResult(null)}
              onDownloadReport={handleDownloadPdfReport}
            />
          </div>

          {/* Extracted Resume Text */}
          {resumeText && (
            <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-left shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                <h3 className="text-base font-bold text-white">Extracted Resume Text</h3>
                <span className="text-xs text-slate-400 font-mono">{resumeText.split(/\s+/).length} words</span>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-xl bg-slate-950 p-4 border border-slate-800/80 font-mono text-xs leading-relaxed text-slate-300">
                <p className="whitespace-pre-wrap">{resumeText}</p>
              </div>
            </div>
          )}

          {/* Job Description */}
          <div id="job-description-section" className="mx-auto mt-8 max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-left shadow-xl">
            <div className="border-b border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-white">Target Job Description</h3>
              <p className="mt-1 text-xs text-slate-400">
                Paste the job description you want to compare against your resume for keyword matching.
              </p>
            </div>

            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job description here..."
              rows="6"
              className="w-full resize-none rounded-xl border border-slate-700/80 bg-slate-950 p-4 text-xs sm:text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition"
            />

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => analyzeJobDescription(jobDescription)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer active:scale-[0.98]"
              >
                Analyze Job
              </button>
              <button
                type="button"
                onClick={checkAtsScore}
                disabled={isCheckingAts}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-emerald-950/40 transition hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 cursor-pointer active:scale-[0.98]"
              >
                {isCheckingAts ? "Evaluating ATS..." : "Check ATS Match with Job"}
              </button>
              {Boolean(atsResult || suggestionsData || matchingSkills.length > 0) && (
                <button
                  type="button"
                  onClick={handleDownloadPdfReport}
                  className="rounded-xl border border-blue-500/40 bg-blue-950/60 px-4 py-2.5 text-xs sm:text-sm font-semibold text-blue-300 transition hover:bg-blue-900/60 hover:text-white cursor-pointer active:scale-[0.98]"
                >
                  Download PDF Report
                </button>
              )}
            </div>
          </div>

          {/* Matching Skills */}
          {matchingSkills.length > 0 && (
            <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-5 text-left shadow-lg">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Matching Skills ({matchingSkills.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {matchingSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-950/50 px-2.5 py-1 text-xs font-medium text-emerald-300"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Missing Skills */}
          {missingSkills.length > 0 && (
            <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-5 text-left shadow-lg">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-rose-400">
                Missing Skills ({missingSkills.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {missingSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-rose-500/30 bg-rose-950/50 px-2.5 py-1 text-xs font-medium text-rose-300"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Resume Match Score */}
          {jobSkills.length > 0 && (
            <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-center shadow-lg">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Resume Match Score
              </h4>
              <p className="mt-2 text-4xl sm:text-5xl font-extrabold text-blue-400">
                {matchPercentage}%
              </p>
              <div className="mt-3 mx-auto max-w-md h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    matchPercentage >= 80 ? "bg-emerald-500" : matchPercentage >= 50 ? "bg-blue-500" : "bg-rose-500"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(5, matchPercentage))}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-slate-400">
                {matchingSkills.length} out of {jobSkills.length} required skills match your resume.
              </p>
              {matchPercentage >= 80 && (
                <p className="mt-2 text-xs font-medium text-emerald-400">
                  Excellent match! Your resume matches most of the required skills.
                </p>
              )}
              {matchPercentage >= 50 && matchPercentage < 80 && (
                <p className="mt-2 text-xs font-medium text-amber-400">
                  Good match, but you can improve your resume by adding some missing skills.
                </p>
              )}
              {matchPercentage < 50 && (
                <p className="mt-2 text-xs font-medium text-rose-400">
                  Your resume has several skill gaps for this job.
                </p>
              )}
            </div>
          )}

          {/* Why This Score */}
          <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-left shadow-lg">
            <h4 className="mb-2 text-base font-bold text-white">Why This Score?</h4>
            <p className="text-xs leading-relaxed text-slate-400">
              Your score is calculated by comparing the skills detected in your resume with the skills required in the job description.
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/20 p-3">
                <span className="font-semibold text-emerald-400">Matched</span>
                <p className="text-lg font-bold text-emerald-300 mt-1">{matchingSkills.length} skills</p>
              </div>
              <div className="rounded-xl bg-rose-950/20 border border-rose-500/20 p-3">
                <span className="font-semibold text-rose-400">Missing</span>
                <p className="text-lg font-bold text-rose-300 mt-1">{missingSkills.length} skills</p>
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <span className="font-semibold text-slate-400">Total Required</span>
                <p className="text-lg font-bold text-white mt-1">{jobSkills.length} skills</p>
              </div>
            </div>
          </div>

          {/* AI Resume Improvement Suggestions Card */}
          <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-left shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-4 mb-4">
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">AI Resume Improvement Suggestions</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Get personalized recommendations to fix missing sections, replace weak verbs, quantify project impact, and eliminate ATS keyword gaps.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={analyzeWithAI}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer active:scale-[0.98]"
              >
                {isAnalyzing ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>Analyzing Resume...</span>
                  </>
                ) : (
                  <span>Get AI Improvement Suggestions</span>
                )}
              </button>

              {suggestionsData && (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadPdfReport}
                    className="rounded-xl border border-blue-500/40 bg-blue-950/60 px-4 py-2.5 text-xs sm:text-sm font-semibold text-blue-300 transition hover:bg-blue-900/60 hover:text-white cursor-pointer active:scale-[0.98]"
                  >
                    Download PDF Report
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSuggestionsData(null);
                      setSuggestionsError("");
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white cursor-pointer active:scale-[0.98]"
                  >
                    Clear Suggestions
                  </button>
                </>
              )}
            </div>

            {suggestionsError && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-xs text-rose-300">
                Notice: {suggestionsError}
              </div>
            )}

            <ResumeSuggestionsCard
              suggestionsData={suggestionsData}
              isLoading={isAnalyzing}
              onAnalyze={analyzeWithAI}
              onClear={() => {
                setSuggestionsData(null);
                setSuggestionsError("");
              }}
              hasJobDescription={Boolean(jobDescription && jobDescription.trim())}
              onDownloadReport={handleDownloadPdfReport}
            />
          </div>
        </div>
      </section>

      {/* Professional Resume Builder */}
      <ResumeBuilderSection
        apiBaseUrl={API_BASE_URL}
        token={token}
        onCheckAtsScore={handleCheckAtsFromBuilder}
      />

      {/* Job Role Recommendations */}
      <JobRecommendationsSection
        apiBaseUrl={API_BASE_URL}
        resumeText={resumeText}
        token={token}
        onApplyJobDescription={(desc) => {
          setJobDescription(desc);
          document.getElementById("job-description-section")?.scrollIntoView({ behavior: "smooth" });
        }}
      />

      {/* Resume Skill Gap Analyzer */}
      <SkillGapAnalyzerSection
        apiBaseUrl={API_BASE_URL}
        resumeText={resumeText}
        token={token}
        onApplyJobDescription={(desc) => {
          setJobDescription(desc);
          document.getElementById("job-description-section")?.scrollIntoView({ behavior: "smooth" });
        }}
      />

      {/* Resume Version Comparison */}
      <ResumeCompareSection
        apiBaseUrl={API_BASE_URL}
        currentResumeText={resumeText}
        currentFileName={file?.name}
        currentJobDescription={jobDescription}
        extractTextFromPDF={extractTextFromPDF}
      />

      {/* Standalone Dashboard Analytics */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
        <DashboardAnalytics
          apiBaseUrl={API_BASE_URL}
          token={token}
          currentUser={currentUser}
          isAuthenticated={isAuthenticated}
          resumeHistory={resumeHistory}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onDeleteResume={deleteResume}
        />
      </section>

      {/* Resume History Section */}
      <section className="px-4 sm:px-6 lg:px-8 pb-16">
        <section id="history-section" className="mx-auto mt-12 max-w-6xl rounded-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl sm:p-8 backdrop-blur-xl">
          {/* History Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Resume History</h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-400">
                {isAuthenticated
                  ? `Saved resumes for @${currentUser.username} - private to your account`
                  : "Your saved resumes - sign in to view and manage your history"}
              </p>
            </div>

            <div className="rounded-xl border border-blue-900/40 bg-blue-950/30 px-5 py-2.5 text-center self-start sm:self-auto">
              <p className="text-2xl font-bold text-blue-400">{isAuthenticated ? resumeHistory.length : "-"}</p>
              <p className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Saved Resumes</p>
            </div>
          </div>

          {!isAuthenticated ? (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 sm:p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-950/60 text-blue-400 mb-4 border border-blue-500/30">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">Personal Resume History is Locked</h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-400 leading-relaxed">
                Sign in or create an account to view and manage your uploaded resumes privately. Each user sees only their own saved resumes.
              </p>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer active:scale-[0.98]"
              >
                Sign In / Sign Up to View History
              </button>
            </div>
          ) : (
            <>
              {/* Search and skill filter */}
              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="relative">
                  <input
                    type="search"
                    value={resumeSearch}
                    onChange={(event) => setResumeSearch(event.target.value)}
                    placeholder="Search by resume filename..."
                    aria-label="Search resumes by filename"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                  <svg className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <select
                  value={selectedSkill}
                  onChange={(event) => setSelectedSkill(event.target.value)}
                  aria-label="Filter resumes by skill"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-2.5 text-sm text-white outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                >
                  <option value="All">All Skills</option>
                  {allDetectedSkills.map((skill) => (
                    <option key={skill} value={skill}>{skill}</option>
                  ))}
                </select>
              </div>

              <p className="mt-4 text-xs text-slate-400" aria-live="polite">
                Showing {filteredResumes.length} of {resumeHistory.length} saved resumes
              </p>

              {resumeHistory.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-10 text-center">
                  <p className="text-base font-semibold text-slate-200">No saved resumes in your account</p>
                  <p className="mt-2 text-xs text-slate-400">Upload a PDF resume above while signed in and it will be saved here automatically.</p>
                </div>
              ) : filteredResumes.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 px-6 py-8 text-center">
                  <p className="font-medium text-slate-200">No matching resumes found</p>
                  <p className="mt-2 text-xs text-slate-400">Try another filename or choose All Skills.</p>
                </div>
              ) : (
                <div className="mt-6 grid gap-4">
                  {filteredResumes.map((resume) => (
                    <div
                      key={resume.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition hover:border-slate-700 hover:bg-slate-900"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="break-all text-base font-semibold text-white">{resume.resumeName || "Untitled resume"}</h3>
                          {resume.createdAt && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              Uploaded {new Date(resume.createdAt).toLocaleString()}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="shrink-0 rounded-full bg-blue-950 px-2.5 py-0.5 text-xs font-semibold text-blue-400 border border-blue-500/30">
                            ID: {resume.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteResume(resume.id)}
                            className="rounded-lg border border-rose-500/30 bg-rose-950/20 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-900/40 hover:text-white cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-800/80">
                        <p className="mb-2 text-xs font-medium text-slate-400">Detected Skills</p>
                        <div className="flex flex-wrap gap-1.5">
                          {resume.skills
                            ? resume.skills.split(",").map((skill) => skill.trim()).filter(Boolean).map((skill) => (
                                <span key={`${resume.id}-${skill}`} className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] text-slate-300">
                                  {skill}
                                </span>
                              ))
                            : <span className="text-xs text-slate-500 italic">No skills detected</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-800/80 px-4 sm:px-6 lg:px-8 py-16">
        <div className="mx-auto max-w-6xl">
          <div className="text-center mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Enterprise Capabilities</span>
            <h2 className="mt-2 text-3xl font-extrabold text-white tracking-tight">Everything You Need to Get Hired</h2>
            <p className="mt-3 text-sm text-slate-400 max-w-xl mx-auto">
              Our intelligent, rule-based career toolkit helps candidates optimize resumes for ATS and hiring managers without third-party data tracking.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-slate-700 hover:bg-slate-900">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-950/80 text-blue-400 border border-blue-500/30 mb-4">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white">ATS Analysis & Scoring</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Instant parsing of section architecture, contact information, formatting checks, and keyword density benchmarked against industry standards.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-slate-700 hover:bg-slate-900">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-950/80 text-indigo-400 border border-indigo-500/30 mb-4">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white">Job Matching & Recommendations</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Match your verified skills with custom job descriptions or explore recommended standard developer roles with fit percentages.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-slate-700 hover:bg-slate-900">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 mb-4">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white">Skill Gaps & Version Diffs</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Actionable step-by-step learning roadmaps, transferable partial skills, and side-by-side version diff comparisons to verify measurable progress.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="border-t border-slate-800/80 px-4 sm:px-6 lg:px-8 py-16 text-center">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">About ResumeAI</h2>
          <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-400">
            ResumeAI is a modern resume optimization platform designed to give engineers, students, and professionals transparent, actionable insights into their job readiness. Built with React and Spring Boot.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 px-4 sm:px-6 lg:px-8 py-8 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>ResumeAI - AI Resume Analyzer &copy; {new Date().getFullYear()} All rights reserved.</p>
          <div className="flex items-center gap-4 text-slate-400">
            <a href="#" className="hover:text-white transition">Back to Top</a>
            <span>&bull;</span>
            <a href="#privacy" onClick={(e) => { e.preventDefault(); alert("Data is kept private to your authenticated user account."); }} className="hover:text-white transition">Privacy</a>
            <span>&bull;</span>
            <a href="#terms" onClick={(e) => { e.preventDefault(); alert("Standard rule-based resume analysis application."); }} className="hover:text-white transition">Terms</a>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        apiBaseUrl={API_BASE_URL}
      />
    </div>
  );
}

export default App;
