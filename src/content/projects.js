/**
 * One object per project. Each has its own page at /projects/<slug>.
 * Leave a field as null (or []) until you have the real content.
 *
 * Shown in the showcase on the main page:
 *   tagline     : string                 the line under the title
 *   screenshot  : 'images/projects/name.png'
 *   paper       : page colour behind a screenshot that is not 16:9 (optional)
 *   about       : string                 a short paragraph
 *   highlights  : array of strings       engineering highlights
 *   stack, github, demo                  demo is null when there is no live version
 *
 * Shown on the project's own page:
 *   overview, problem, implementation, challenges : string, or array of paragraphs
 *   objectives, features                          : array of strings
 *   architecture                                  : { image: 'files/...', caption: '...' } or string
 *   screenshots                                   : [{ image: 'files/...', caption: '...' }]
 *   github, demo                                  : full URLs
 *   depth                                         : where in the ocean the page is set (0 beach, 1 = 100 m)
 */
const empty = {
  tagline: null,
  screenshot: null,
  about: null,
  highlights: [],
  overview: null,
  problem: null,
  objectives: [],
  features: [],
  stack: [],
  architecture: null,
  screenshots: [],
  implementation: null,
  challenges: null,
  github: null,
  demo: null,
};

const projects = [
  {
    ...empty,
    slug: 'ipl-auction-arena',
    title: 'IPL Auction Arena',
    tagline: 'Private Multiplayer IPL Auction Simulator',
    screenshot: 'images/projects/ipl-auction-arena.webp',
    paper: '#050c1a',
    about:
      'A private multiplayer IPL auction simulator where friends can create auction rooms, select franchises and participate in live player bidding to build their squads.',
    highlights: [
      'Private Multiplayer Auction Rooms',
      'Real-Time Bidding & Squad Management',
      'Custom Auction Settings for 4–10 Teams',
      'Unique Franchise Selection',
      'Host-Controlled Auction Management',
      'Built with React & Supabase',
    ],
    stack: [
      'React',
      'JavaScript',
      'CSS',
      'Tailwind CSS',
      'Vite',
      'Node.js',
      'Express.js',
      'Supabase',
      'PostgreSQL',
    ],
    demo: 'https://gsr-iplauctionarena.vercel.app/',
    github: 'https://github.com/gandhamsriram/gsr-iplauctionarena-showcase',
    depth: 0.36,
  },
  {
    ...empty,
    slug: 'echovault',
    title: 'EchoVault',
    tagline: 'AI-Powered Personal Knowledge Management Platform',
    screenshot: 'images/projects/echovault.png',
    paper: '#ffffff',
    about:
      'EchoVault is an AI-powered platform that helps users store, organize, and search their personal documents and information. It uses AI to understand stored content and provide relevant answers through an intelligent chatbot.',
    highlights: [
      'AI-Powered Document Management',
      'Intelligent Semantic Search',
      'RAG-Based AI Chatbot',
      'Interactive Knowledge Graph',
      'Secure User Authentication',
      'Multi-Format File Support',
    ],
    stack: [
      'React',
      'TypeScript',
      'Tailwind CSS',
      'Node.js',
      'Express.js',
      'Python',
      'FastAPI',
      'Google Gemini',
      'Supabase',
      'PostgreSQL',
    ],
    demo: 'https://echovault-frontend-delta.vercel.app/',
    github: 'https://github.com/gandhamsriram/echovault',
    depth: 0.44,
  },
  {
    ...empty,
    slug: 'hostelease',
    title: 'HostelEase',
    tagline: 'Hostel Room Booking & Management Platform',
    screenshot: 'images/projects/hostelease.png',
    about:
      'HostelEase is a full-stack hostel management platform that makes room booking, student management, payments, and laundry services easier. It provides separate portals for students and administrators to manage hostel activities.',
    highlights: [
      'Separate Student & Admin Portals',
      'Real-Time Room Availability & Booking',
      'Online Payments & Refund Management',
      'Laundry Management with Code Verification',
      'PDF Payment Receipts',
      'Real-Time Notifications & Announcements',
    ],
    stack: ['React', 'Vite', 'Tailwind CSS', 'Node.js', 'Express.js', 'MongoDB', 'Mongoose', 'Socket.IO', 'JWT', 'Axios'],
    demo: 'https://hostelease-app.vercel.app/',
    github: 'https://github.com/gandhamsriram/hbs',
    depth: 0.52,
  },
  {
    ...empty,
    slug: 'knowledgegpt',
    title: 'KnowledgeGPT',
    tagline: 'AI-Powered Learning Assistant',
    screenshot: 'images/projects/knowledgegpt.png',
    paper: '#f6f8fc',
    about:
      'KnowledgeGPT is an AI-powered learning platform developed during my summer internship. It helps users understand topics, summarize information, and learn more effectively using Generative AI. It provides an interactive learning experience with AI-powered assistance and personalized learning tools.',
    highlights: [
      'AI-Powered Conversational Assistant',
      'Intelligent Content Summarization',
      'AI-Based Flashcard Generation',
      'Interactive Learning Tools',
      'Firebase Authentication',
      'Cloud-Based Data Storage',
    ],
    stack: ['Python', 'Streamlit', 'Google Gemini', 'Hugging Face Transformers', 'PyTorch', 'Firebase'],
    demo: 'https://knowledgegpt49.streamlit.app/',
    github: 'https://github.com/gandhamsriram/KnowledgeGPT',
    depth: 0.6,
  },
  {
    ...empty,
    slug: 'obsidian-terminal',
    title: 'Obsidian Terminal',
    tagline: 'Real-Time Stock Trading Simulation Platform',
    screenshot: 'images/projects/stock-simulation.png',
    about:
      'Obsidian Terminal is a stock trading simulation platform that allows users to experience stock market trading using virtual money. It features live-updating stock prices, interactive trading charts, automated trading bots, portfolio tracking and competitive leaderboards.',
    highlights: [
      'Real-Time Stock Price Simulation',
      'Automated Algorithmic Trading Bots',
      'Interactive Buy & Sell Trading Terminal',
      'Portfolio & Transaction Tracking',
      'Competitive Leaderboard Rankings',
      'Secure User Authentication',
    ],
    stack: [
      'React',
      'Vite',
      'Tailwind CSS',
      'Zustand',
      'Node.js',
      'Express.js',
      'MongoDB',
      'Mongoose',
      'Socket.IO',
      'JWT',
      'Recharts',
    ],
    demo: 'https://obsidian-terminal-dun.vercel.app/',
    github: 'https://github.com/gandhamsriram/stock-simulation',
    depth: 0.725,
  },
  {
    ...empty,
    slug: 'ai-cloud-chatbot',
    title: 'AI-Powered Cloud Chatbot',
    tagline: 'AWS & Hugging Face',
    screenshot: 'images/projects/cloud-chatbot.png',
    about:
      'An AI-powered cloud chatbot that provides intelligent responses to user queries using Hugging Face models and AWS services. It uses Amazon Lex for conversations and AWS Lambda for backend processing. The frontend is hosted on Amazon S3, providing a simple and interactive chatbot experience.',
    highlights: [
      'AI-Powered Conversational Chatbot',
      'Amazon Lex Integration',
      'AWS Lambda Serverless Backend',
      'Hugging Face Model Integration',
      'Amazon S3 Static Website Hosting',
      'Interactive Chat Interface',
    ],
    stack: ['AWS (Amazon Lex, AWS Lambda, Amazon S3)', 'Hugging Face', 'HTML', 'CSS', 'JavaScript'],
    demo: null,
    github: 'https://github.com/gandhamsriram/cloud-project',
    depth: 0.945,
  },
  {
    ...empty,
    slug: 'edgecloud-nsga2',
    title: 'EdgeCloud-NSGA2',
    tagline: 'Multi-Objective Task Scheduling in Dynamic Edge–Cloud Environments',
    screenshot: 'images/projects/urop-project.png',
    about:
      'EdgeCloud-NSGA2 is a research project that focuses on intelligent task scheduling in dynamic Edge–Cloud environments. It uses NSGA-II and an enhanced Change-Aware NSGA-II algorithm to optimize latency, energy consumption, execution cost, and resource utilization. It also provides a dashboard to manage servers, generate tasks, run simulations, and compare scheduling algorithms.',
    highlights: [
      'Multi-Objective NSGA-II Optimization',
      'Enhanced Change-Aware CA-NSGA-II',
      'Dynamic Edge & Cloud Task Scheduling',
      'Real-Time IoT Sensor Integration',
      'Algorithm Performance Comparison',
      'Interactive Simulation & Analytics Dashboard',
    ],
    stack: ['Java 17', 'Spring Boot', 'React', 'Vite', 'Tailwind CSS', 'MongoDB', 'REST APIs', 'Axios', 'Recharts'],
    demo: null,
    github: 'https://github.com/gandhamsriram/urop_project',
    depth: 0.835,
  },
  {
    ...empty,
    slug: 'loan-approval-prediction',
    title: 'Loan Approval Prediction System',
    tagline: 'Machine Learning Based Prediction',
    screenshot: 'images/projects/loan-prediction.png',
    about:
      'The Loan Approval Prediction System is a machine learning project that predicts whether a loan application is likely to be approved based on applicant details and financial information. It compares multiple machine learning algorithms and evaluates their performance to identify a suitable prediction model.',
    highlights: [
      'Data Preprocessing & Feature Encoding',
      'Multiple ML Model Training',
      'Random Forest Classification',
      'Loan Eligibility Prediction',
      'Model Performance Comparison',
      'Model Evaluation & Visualization',
    ],
    stack: ['Python', 'Pandas', 'NumPy', 'Scikit-learn', 'Matplotlib', 'Seaborn'],
    demo: null,
    github: 'https://github.com/gandhamsriram/Loanpredictionsystem',
    depth: 0.9,
  },
  {
    ...empty,
    slug: 'riderguard',
    title: 'RiderGuard',
    tagline: 'Smart Two-Wheeler Rider Safety & Behavior Monitoring System',
    screenshot: 'images/projects/riderguard.png',
    about:
      'RiderGuard is a smart two-wheeler safety monitoring platform that analyzes riding behavior using vehicle telemetry data. It uses AI and machine learning to detect risky riding patterns, monitor live rides, track GPS routes, and generate safety reports to help riders improve their riding habits.',
    highlights: [
      'Telemetry Data Upload & Processing',
      'AI-Based Riding Behavior Analysis',
      'Real-Time Ride Monitoring',
      'GPS Route Tracking & Risk Detection',
      'Accident Risk Prediction',
      'Automated PDF Safety Reports',
    ],
    stack: [
      'React 19',
      'Vite',
      'Python',
      'FastAPI',
      'WebSockets',
      'Pandas',
      'NumPy',
      'Scikit-learn',
      'SQLite',
      'Chart.js',
      'Leaflet',
    ],
    demo: null,
    github: 'https://github.com/gandhamsriram/riderguard',
    depth: 0.17,
  },
];
export default projects;
