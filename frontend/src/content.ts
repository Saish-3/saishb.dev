/* ============================================================
   03 — SAISH BHUJBAL · single source of truth for all copy.
   Edit anything here; the site reads it from this file only.
   Placeholders are marked [EDIT: ...] — replace them with real,
   verifiable facts. Never invent achievements.
   ============================================================ */

export const IDENTITY = {
  name: "Saish Bhujbal",
  number: "03",
  github: "https://github.com/Saish-3",
  linkedin: "https://www.linkedin.com/in/saish-bhujbal-99a56b301/",
  x: "https://x.com/SaishBhujbal",
  email: "saishbhujbal03@gmail.com",
};

export const HERO = {
  headline: ["Every player has a position.", "Every position has a purpose.", "Here's mine."],
};

export interface Player {
  shirt: string;
  role: string;
  title: string;
  x: number;
  y: number;
  story: string;
  tags: string[];
}

/* 11 players, 4-3-3, listed in PASSING ORDER.
   Football roles are storytelling devices, not claims about my real position. */
export const PLAYERS: Player[] = [
  {
    shirt: "01",
    role: "GK",
    title: "The Foundation",
    x: 10,
    y: 50,
    story:
      "Curiosity got me started, and building things taught me how technology really works. ",
    tags: ["CURIOSITY", "ORIGINS"],
  },
  {
    shirt: "02",
    role: "LB",
    title: "The Discipline",
    x: 28,
    y: 14,
    story:
      "Football taught me that consistency beats talent, and I learn and build the same way.",
    tags: ["CONSISTENCY", "FOOTBALL"],
  },
  {
    shirt: "04",
    role: "CB",
    title: "The Engineer",
    x: 25,
    y: 38,
    story:
      "I work in Python, Java, JavaScript, SQL and FastAPI, always chasing sound engineering.",
    tags: ["PYTHON", "FASTAPI"],
  },
  {
    shirt: "05",
    role: "CB",
    title: "The Problem Solver",
    x: 25,
    y: 62,
    story:
      "I break problems down, practise DSA and debug patiently until things click.",
    tags: ["DSA", "DEBUGGING"],
  },
  {
    shirt: "03",
    role: "RB",
    title: "The Explorer",
    x: 28,
    y: 86,
    story:
      "I experiment with AI and new tools to see what's genuinely possible.",
    tags: ["AI", "EXPERIMENTS"],
  },
  {
    shirt: "06",
    role: "DM",
    title: "The Builder",
    x: 43,
    y: 50,
    story:
      "I learn best by building real projects, from idea to working product.",
    tags: ["PROJECTS", "SHIPPING"],
  },
  {
    shirt: "08",
    role: "CM",
    title: "The Collaborator",
    x: 56,
    y: 28,
    story:
      "Open source and teamwork taught me to learn fast from other developers.",
    tags: ["OPEN SOURCE", "TEAMWORK"],
  },
  {
    shirt: "10",
    role: "CM",
    title: "The Experimenter",
    x: 56,
    y: 72,
    story:
      "Hackathons and automation keep me testing ideas quickly and learning from what breaks.",
    tags: ["HACKATHONS", "AUTOMATION"],
  },
  {
    shirt: "11",
    role: "LW",
    title: "The Creator",
    x: 76,
    y: 16,
    story:
      "I like turning rough product ideas into things people might actually use.",
    tags: ["PRODUCT THINKING", "IDEAS"],
  },
  {
    shirt: "07",
    role: "RW",
    title: "The Next Move",
    x: 76,
    y: 84,
    story:
      "I want to join ambitious startups and build products that solve meaningful problems.",
    tags: ["AMBITION", "STARTUPS"],
  },
  {
    shirt: "09",
    role: "ST",
    title: "The Finisher",
    x: 84,
    y: 50,
    story:
      "Ideas matter less than shipping, so I focus on delivering things that work.",
    tags: ["EXECUTION", "DELIVERY"],
  },
];

export interface Project {
  matchNo: string;
  fixture: string;
  score: string;
  name: string;
  tagline: string;
  problem: string;
  stack: string[];
  contribution: string;
  github: string;
  demo: string;
  image?: string;
  placeholderText?: string;
  reportDetails?: { label: string; value: string }[];
  certificateUrl?: string;
}

export const PROJECTS_SECTION = {
  label: "SELECTED WORK",
  heading: "PROJECTS",
  paragraph:
    "A few things I've built and worked on. Open any card to see the problem, what I did and how it turned out.",
};

export const PROJECTS: Project[] = [
  {
    matchNo: "MATCH 01",
    fixture: "SAISH BHUJBAL vs UNIVERSITY FINALS",
    score: "1 – 0",
    name: "SGPA",
    tagline: "Smart academic score and study planning platform.",
    problem:
      "During university finals I wanted to know exactly how much I needed to score in my upcoming examinations — based on my internal assessment marks — to achieve my desired CGPA. Repeating those calculations by hand for every possibility was slow and error-prone.",
    stack: ["Web application", "[EDIT: add exact stack]"],
    contribution:
      "I built it myself: modelling credit-weighted SGPA targets, computing the marks required in each pending component, and turning that into a required-marks focus plan with sprints and focus topics.",
    github: "https://github.com/Saish-3/SGPA",
    demo: "https://sgpa-sigma.vercel.app/",
    image: "/project-sgpa-webp.webp",
  },
  {
    matchNo: "MATCH 02",
    fixture: "SAISH BHUJBAL vs PAYMENT FRAUD",
    score: "2 – 1",
    name: "PAYIT",
    tagline: "Real-time UPI fraud detection and payment platform.",
    problem:
      "UPI payments move fast, and so do fraud attempts. Payit pairs a working payments experience with a machine-learning-powered fraud detection layer, so risky transactions get caught instead of trusted.",
    stack: ["Machine learning", "[EDIT: add exact stack]"],
    contribution: "[EDIT: add what you personally built and owned]",
    github: "https://github.com/BankimKamila185/payit-",
    demo: "https://payit-mu.vercel.app/",
    image: "/project-payit.png",
  },
  {
    matchNo: "MATCH 03",
    fixture: "SAISH BHUJBAL vs REAL-WORLD SERVICE",
    score: "3 – 0",
    name: "CHINMAYA VIBHOOTI: Volunteering and technical service",
    tagline: "A week of hands-on technical service at Chinmaya Vibhooti Vision Centre.",
    problem: "",
    stack: [],
    contribution: "",
    github: "",
    demo: "",
    certificateUrl: "/certificates/chinmaya-vibhooti.pdf",
    reportDetails: [
      {
        label: "ORGANISATION",
        value:
          "Chinmaya Vibhooti Vision Centre (a branch of Central Chinmaya Mission Trust), Kolwan, Pune",
      },
      { label: "DURATION", value: "11 July 2026 to 17 July 2026" },
      {
        label: "WHAT I DID (1)",
        value: "Helped with back-end work related to the centre's Fire and Safety protocol.",
      },
      {
        label: "WHAT I DID (2)",
        value: "Created an app for inputting visitor counts at Chinmaya Jeevan Darshan.",
      },
      { label: "SIGNED BY", value: "Trishna Gulrajani, Chief Operating Officer" },
      { label: "TECHNOLOGIES", value: "[EDIT: add the stack you used]" },
    ],
  },
  {
    matchNo: "MATCH 04",
    fixture: "SAISH BHUJBAL vs CUSTOMER CHURN",
    score: "4 – 0",
    name: "CUSTOMER CHURN PREDICTOR",
    tagline: "A machine learning app that predicts whether an e-commerce customer is about to leave.",
    problem:
      "E-commerce companies lose customers without seeing it coming. The model estimates the likelihood that a customer will churn, so a business can run retention campaigns before they leave.",
    stack: [
      "Python",
      "XGBoost",
      "Scikit-learn",
      "Pandas",
      "NumPy",
      "imbalanced-learn (SMOTE)",
      "Joblib",
      "Streamlit",
      "Google Colab",
      "Streamlit Cloud",
    ],
    contribution:
      "Built the project end to end: data preparation, model training and evaluation, and a deployed web app. [EDIT: confirm and add anything specific]",
    github: "https://github.com/Saish-3/Customer-churn",
    demo: "https://customerchurn-predictorapp.streamlit.app/",
    image: "",
    placeholderText: "[EDIT: add an app screenshot]",
    reportDetails: [
      {
        label: "PROBLEM STATEMENT",
        value:
          "E-commerce companies lose customers without seeing it coming. The model estimates the likelihood that a customer will churn, so a business can run retention campaigns before they leave.",
      },
      {
        label: "TECHNOLOGIES",
        value:
          "Python, XGBoost, Scikit-learn, Pandas, NumPy, imbalanced-learn (SMOTE), Joblib, Streamlit, Google Colab, Streamlit Cloud",
      },
      {
        label: "MY CONTRIBUTION",
        value:
          "Built the project end to end: data preparation, model training and evaluation, and a deployed web app. [EDIT: confirm and add anything specific]",
      },
      {
        label: "THE APP",
        value:
          "Fill in a customer's details and get an instant churn prediction, a churn probability, a High / Medium / Low risk level, and a suggested retention action for each level.",
      },
    ],
  },
  {
    matchNo: "MATCH 05",
    fixture: "SAISH BHUJBAL vs REPETITIVE JOB APPLICATIONS",
    score: "5 – 0",
    name: "YC AUTO-APPLY",
    tagline: "An automation tool that fills in and submits job applications on Y Combinator's Work at a Startup.",
    problem:
      "Applying to many startup jobs means typing the same details and answers again and again. This tool automates that routine.",
    stack: ["Node.js", "Playwright", "Google Chrome", "Algolia search API", "systemd timer / Windows Task Scheduler", "Gemini AI"],
    contribution: "[EDIT: describe exactly what you did on this project, e.g. which parts you built, fixed or extended. The repository is owned by IndraJeet-09, so do not state or imply that I created it unless I confirm.]",
    github: "https://github.com/IndraJeet-09/yc-auto-apply",
    demo: "",
    image: "",
    placeholderText: "[EDIT: add a screenshot or terminal capture]",
    reportDetails: [
      {
        label: "PROBLEM STATEMENT",
        value:
          "Applying to many startup jobs means typing the same details and answers again and again. This tool automates that routine.",
      },
      {
        label: "TECHNOLOGIES",
        value:
          "Node.js, Playwright, Google Chrome, Algolia search API, systemd timer / Windows Task Scheduler, Gemini AI (for unfamiliar form questions)",
      },
      {
        label: "MY CONTRIBUTION",
        value:
          "[EDIT: describe exactly what you did on this project, e.g. which parts you built, fixed or extended. The repository is owned by IndraJeet-09, so do not state or imply that I created it unless I confirm.]",
      },
      {
        label: "SAFETY DESIGN",
        value:
          "Dry-run mode, daily application cap, human-like delay of 60 to 150 seconds between applications.",
      },
    ],
  },
];

export const MARQUEE_ITEMS = [
  "PYTHON",
  "JAVA",
  "SQL",
  "DOCKER",
  "LLM SYSTEMS",
  "NEXT.JS",
  "SPRING BOOT",
  "THREE.JS",
  "TYPESCRIPT",
  "SYSTEM DESIGN",
];

export const HOBBIES = [
  { name: "Coding" },
  { name: "Calisthenics" },
  { name: "Dance" },
  { name: "Running" },
  { name: "Baking" },
  { name: "Video Editing" },
  { name: "Spirituality" },
];

export const FIXTURE = {
  kicker: "NEXT FIXTURE — MATCHDAY+",
  headline: "THE NEXT GAME IS BIGGER.",
  paragraph:
    "I'm curious to a fault and I finish what I start. The next game is bigger: ambitious products, meaningful problems, teams that move. I'm ready to play.",
};
