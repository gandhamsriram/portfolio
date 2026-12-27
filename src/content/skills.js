/**
 * Exact original categories and skills preserved, plus the 5 requested technologies:
 * Java (Programming Languages) and FastAPI, Supabase, Docker, Vercel (Backend, Database & Cloud).
 * Every skill includes an iconKey and an accurate 1–2 line beginner-friendly description.
 */
const skills = [
  {
    id: 'programming-languages',
    name: 'Programming Languages',
    icon: 'code',
    emoji: '💻',
    items: [
      {
        name: 'C',
        iconKey: 'c',
        description:
          'A foundational procedural programming language used to understand memory management, pointers, and low-level system design.',
      },
      {
        name: 'C++',
        iconKey: 'cpp',
        description:
          'An extension of C supporting object-oriented programming. Commonly used for high-performance software, system architecture, and competitive programming.',
      },
      {
        name: 'Java',
        iconKey: 'java',
        description:
          'A general-purpose programming language widely used for backend applications, enterprise software, and Android development.',
      },
      {
        name: 'Python',
        iconKey: 'python',
        description:
          'A high-level, readable programming language popular for scripting, backend development, data engineering, and building AI/ML models.',
      },
      {
        name: 'JavaScript',
        iconKey: 'javascript',
        description:
          'The dynamic language powering the modern web, used for interactive frontends, single-page applications, and server-side runtimes via Node.js.',
      },
      {
        name: 'SQL',
        iconKey: 'sql',
        description:
          'Structured Query Language used to query, design, and manage relational database schemas and extract insights from structured data.',
      },
    ],
  },
  {
    id: 'web-technologies',
    name: 'Web Technologies',
    icon: 'window',
    emoji: '🌐',
    items: [
      {
        name: 'HTML5',
        iconKey: 'html',
        description:
          'The standard markup language of the web used to structure content, construct semantic layouts, and support accessibility and SEO.',
      },
      {
        name: 'CSS3',
        iconKey: 'css',
        description:
          'Cascading Style Sheets used to design web pages with responsive layouts, typography, color systems, and smooth animations.',
      },
      {
        name: 'Bootstrap',
        iconKey: 'bootstrap',
        description:
          'A popular CSS framework providing pre-built grid systems and components for building responsive, mobile-first websites quickly.',
      },
      {
        name: 'React.js',
        iconKey: 'react',
        description:
          'A JavaScript library used to build interactive user interfaces with reusable components.',
      },
      {
        name: 'Node.js',
        iconKey: 'node',
        description:
          'A server-side JavaScript runtime built on Chrome’s V8 engine, used for writing fast, non-blocking APIs and web services.',
      },
      {
        name: 'Express.js',
        iconKey: 'express',
        description:
          'A fast, minimalist web framework for Node.js commonly used to build RESTful APIs and backend web applications.',
      },
    ],
  },
  {
    id: 'backend-database-cloud',
    name: 'Backend, Database & Cloud',
    icon: 'database',
    emoji: '☁️',
    items: [
      {
        name: 'Firebase',
        iconKey: 'firebase',
        description:
          'Google’s backend platform providing authentication, real-time databases, cloud storage, and static hosting for web and mobile apps.',
      },
      {
        name: 'REST APIs',
        iconKey: 'rest_api',
        description:
          'Representational State Transfer APIs using standard HTTP methods (GET, POST, PUT, DELETE) to connect client interfaces with backend services.',
      },
      {
        name: 'JSON Storage',
        iconKey: 'json_storage',
        description:
          'Using structured JavaScript Object Notation files for lightweight configuration, client-side persistence, and API data exchange.',
      },
      {
        name: 'MongoDB',
        iconKey: 'mongodb',
        description:
          'A NoSQL database used to store and manage application data in flexible document formats.',
      },
      {
        name: 'AWS Lambda',
        iconKey: 'aws_lambda',
        description:
          'A serverless compute service on AWS that runs event-driven code without provisioning or managing servers.',
      },
      {
        name: 'AWS EC2',
        iconKey: 'aws_ec2',
        description:
          'Amazon Elastic Compute Cloud, offering scalable virtual servers in the cloud to host applications and backend workloads.',
      },
      {
        name: 'AWS S3',
        iconKey: 'aws_s3',
        description:
          'Amazon Simple Storage Service, a scalable object storage service used for hosting files, backups, and static assets.',
      },
      {
        name: 'FastAPI',
        iconKey: 'fastapi',
        description:
          'A modern Python framework used to build high-performance backend applications and REST APIs.',
      },
      {
        name: 'Supabase',
        iconKey: 'supabase',
        description:
          'An open-source backend platform built on PostgreSQL. It provides database, authentication, storage, and APIs for modern applications.',
      },
      {
        name: 'Docker',
        iconKey: 'docker',
        description:
          'A platform used to package applications and their dependencies into containers for consistent development and deployment.',
      },
      {
        name: 'Vercel',
        iconKey: 'vercel',
        description:
          'A cloud platform used to deploy and host web applications, with features for automated deployments and frontend development.',
      },
    ],
  },
  {
    id: 'sap-skills',
    name: 'SAP Skills',
    icon: 'cloud',
    emoji: '🏢',
    items: [
      {
        name: 'SAP S/4HANA',
        iconKey: 'sap_s4hana',
        description:
          'SAP’s enterprise resource planning (ERP) suite running on the in-memory HANA database to streamline finance, supply chain, and operations.',
      },
      {
        name: 'SAP MM',
        iconKey: 'sap_mm',
        description:
          'SAP Materials Management module covering procurement, goods receipt, material tracking, invoice verification, and inventory control.',
      },
      {
        name: 'SAP SD',
        iconKey: 'sap_sd',
        description:
          'SAP Sales and Distribution module managing customer quotations, sales orders, shipping, billing, and distribution logistics.',
      },
      {
        name: 'SAP PP',
        iconKey: 'sap_pp',
        description:
          'SAP Production Planning module used to plan manufacturing processes, track shop-floor operations, and manage bills of materials.',
      },
      {
        name: 'Material Master',
        iconKey: 'material_master',
        description:
          'The central repository of material-specific data in SAP storing configurations for sales, purchasing, inventory, and production.',
      },
      {
        name: 'Vendor Master',
        iconKey: 'vendor_master',
        description:
          'The centralized supplier database in SAP containing vendor details, purchasing histories, payment terms, and delivery policies.',
      },
      {
        name: 'Inventory Management',
        iconKey: 'inventory_management',
        description:
          'The SAP MM component that records stock movements such as goods receipts, goods issues, and transfers to keep stock data accurate.',
      },
    ],
  },
  {
    id: 'developer-tools',
    name: 'Developer Tools',
    icon: 'server',
    emoji: '🛠️',
    items: [
      {
        name: 'Git',
        iconKey: 'git',
        description:
          'A distributed version control system used to track code changes, manage branches, and collaborate safely across software projects.',
      },
      {
        name: 'GitHub',
        iconKey: 'github',
        description:
          'A cloud-based Git repository hosting platform supporting code collaboration, pull requests, issue tracking, and automated CI/CD workflows.',
      },
      {
        name: 'VS Code',
        iconKey: 'vscode',
        description:
          'Visual Studio Code, a fast, lightweight source code editor with rich debugging, terminal, Git, and extension support.',
      },
      {
        name: 'Virtualization',
        iconKey: 'virtualization',
        description:
          'Technology that creates virtual instances of computers, storage, and networks for isolation, resource efficiency, and testing environments.',
      },
    ],
  },
];

export default skills;
