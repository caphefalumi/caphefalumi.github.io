// The words that change most often: jobs, smaller projects and how to reach me.
export const email = "dangduytoan13l@gmail.com";

export type Smaller = { name: string; href?: string; repo?: string; what: string; made: string };
export const smaller: Smaller[] = [
  { name: "typst-mcp", href: "https://github.com/caphefalumi/typst-web-mcp", what: "Lets an AI assistant open, edit and compile your Typst documents while you watch.", made: "TypeScript, Yjs" },
  { name: "Discord tools for AI agents", what: "More than 140 tools that let coding agents work in Discord, with access rules for each channel. Built at work, so the code is private.", made: "Java, Spring Boot" },
  { name: "Team manager", href: "https://tm-project.id.vn", repo: "https://github.com/caphefalumi/TM-Project", what: "Teams, tasks and detailed permissions, on the web and as a desktop app. Two of us built it.", made: "Vue, Redis, Tauri" },
  { name: "Chess.NET", href: "https://apps.microsoft.com/detail/9nsgrllh9k7z", repo: "https://github.com/caphefalumi/Chess.NET", what: "A chess game in the Microsoft Store. Play a friend on the same network, or the computer.", made: "C#, SplashKit" },
  { name: "Matchsticks", href: "https://github.com/caphefalumi/Matchsticks-ARMLite", what: "The game where you take turns removing matches, drawn pixel by pixel in assembly.", made: "ARM assembly" },
];

export type PathItem = { when: string; what: string; more: string; href?: string };
export const path: PathItem[] = [
  { when: "From January 2027", what: "Junior Developer, Endava", more: "Full-time in Ho Chi Minh City." },
  { when: "December 2026", what: "AWS Certified Solutions Architect, Associate", more: "", href: "https://cp.certmetrics.com/amazon/en/public/verify/credential/5e4f9ca9ed694ef9b3e09861b198f6b5" },
  { when: "April to November 2026", what: "Backend intern, AutoMATE Solutions", more: "Besides the connections: email that tries again when it fails, and a message queue prototype the team took to production." },
  { when: "2025", what: "Fourth place, Solana Swinburne Hackathon", more: "" },
  { when: "2024 to 2027", what: "Computer Science, Swinburne University of Technology", more: "High Distinctions in IoT, cloud architecture, object-oriented programming, deployment, testing and concurrency. I also led a workshop on Git and Docker for other students." },
];

export const tools = [
  { name: "At work", list: "Python, FastAPI, PostgreSQL, Java, Spring Boot, AWS, Terraform, RabbitMQ" },
  { name: "In my own projects", list: "TypeScript, Vue, C#, PyTorch, ONNX, Redis, Tauri, Cloudflare Workers, Docker" },
  { name: "Learning now", list: "More Go, and Mandarin three evenings a week" },
];
