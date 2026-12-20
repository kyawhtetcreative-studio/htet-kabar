# Technology & Engineering Standards

Owner preference: use this as the shared technology reference for this repository and its AI coding agents.

## Operating principles
- Select tools based on the project's actual requirements; this catalogue is a capability reference, not a requirement to use every technology.
- Prefer the simplest secure, maintainable, accessible, performant solution that fits the existing architecture and team skills.
- Inspect the repository, current architecture, dependencies, deployment target, and tests before proposing changes.
- Preserve existing content, features, data, APIs, payment/order records, and user workflows unless the task explicitly authorizes a change.
- Prefer additive, incremental changes. Avoid unnecessary rewrites, migrations, new dependencies, or vendor lock-in.
- Never expose or commit secrets, API keys, tokens, credentials, personal data, or production connection strings.
- Ask before destructive or irreversible changes, production data migrations, changing authentication/payment behavior, merging to the default branch, or deploying.
- Validate with relevant tests, linting, type checks, security checks, accessibility checks, and production builds. Document what was and was not verified.

## Technology catalogue

### Web development
HTML, CSS, JavaScript, Bootstrap, Tailwind CSS, responsive web design, web hosting, domain names, HTTP, HTTPS, TypeScript, React.js, Vue.js, Angular, jQuery, Sass/SCSS, Node.js, Express.js, PHP, Laravel, WordPress, REST APIs, JSON, AJAX, Git, GitHub, Next.js, Nuxt.js, NestJS, GraphQL, WebSocket, WebRTC, microservices, server-side rendering (SSR), static site generation (SSG), progressive web apps (PWA), WebAssembly (WASM), web accessibility (WCAG), web performance optimization, and web security.

### Programming languages and fundamentals
Python, JavaScript, HTML, CSS, Scratch, SQL, C, C++, Java, C#, PHP, Ruby, Kotlin, Swift, Go (Golang), Dart, TypeScript, R, Lua, Perl, Scala, MATLAB, Rust, Haskell, Elixir, Erlang, Clojure, F#, OCaml, Assembly, Fortran, COBOL, Prolog, Zig, Solidity, VHDL, and Verilog.

### Mobile development
Android Studio, Java, Kotlin, Swift, XML, Dart, Flutter, MIT App Inventor, Thunkable, Kodular, React Native, Expo, Ionic, NativeScript, .NET MAUI, Jetpack Compose, SwiftUI, FlutterFlow, Firebase, SQLite, Room Database, Core Data, mobile UI/UX, mobile API integration, Android NDK, Kotlin Multiplatform, advanced Flutter architecture, Clean Architecture, MVVM, MVI, mobile app security, push notifications, background processing, mobile CI/CD, app performance optimization, ARKit, ARCore, mobile app testing, App Store deployment, and Google Play Console.

### Databases and data storage
SQL, MySQL, SQLite, Microsoft Access, PostgreSQL, database fundamentals, tables, primary and foreign keys, CRUD, MongoDB, Firebase Firestore, MariaDB, Microsoft SQL Server, Oracle Database, Redis, Cassandra, Supabase, indexing, relationships, backup, replication, normalization, stored procedures, sharding, clustering, distributed databases, data warehousing, Snowflake, Amazon Redshift, Google BigQuery, CockroachDB, TimescaleDB, query optimization, high availability, database security, data lakes, database architecture, and vector databases.

### AI, machine learning, and intelligent agents
AI, ML, deep learning, Python for AI, NumPy, Pandas, Matplotlib, data science, scikit-learn, Google Colab, TensorFlow, PyTorch, Keras, OpenCV, NLP, computer vision, neural networks, data mining, chatbot development, speech recognition, image classification, object detection, Hugging Face, generative AI, LLMs, transformer architecture, GPT models, reinforcement learning, GANs, diffusion models, RAG, AI agents, LLM fine-tuning, prompt engineering, vector embeddings, multimodal AI, autonomous systems, MLOps, model deployment, AI infrastructure, neural architecture search, federated learning, explainable AI, robotics AI, and edge AI.

### Cybersecurity and networking
Computer and networking fundamentals, Linux basics, Windows security, TCP/IP, DNS, HTTP/HTTPS, firewalls, antivirus, password security, Kali Linux, Wireshark, Nmap, Burp Suite, OWASP, web application security, network security, cryptography, vulnerability assessment, security auditing, SIEM, IDS/IPS, VPN, digital forensics, ethical hacking, authorized penetration testing, malware analysis, reverse engineering, threat intelligence, incident response, Zero Trust, cloud security, application security, DevSecOps, IAM, security architecture, SOC, threat hunting, and cryptographic engineering. Security testing must be authorized and scoped.

### Infrastructure, hosting, and DevOps
Linux, Ubuntu, Windows Server, Apache, Nginx, DNS servers, web servers, FTP, SSH, virtual machines, AWS, GCP, Azure, Docker, Git, GitHub, GitLab, Jenkins, CI/CD, Cloudflare, Vercel, Netlify, DigitalOcean, Kubernetes, Terraform, Docker Swarm, Ansible, Prometheus, Grafana, OpenStack, serverless computing, AWS Lambda, cloud-native architecture, infrastructure as code, DevOps, SRE, load balancing, high availability, distributed systems, multi-cloud, edge computing, cloud security architecture, container orchestration, and observability.

### Graphic design, UI/UX, and media
Canva, Adobe Photoshop, Adobe Illustrator, Figma, Photopea, Pixlr, color theory, typography, logo design, layout design, Adobe InDesign, Lightroom, Premiere Pro, After Effects, DaVinci Resolve, CorelDRAW, Blender, Sketch, Affinity Designer, Affinity Photo, UI design, UX design, motion graphics, video editing, 3D modeling, 3D animation, VFX, character design, 3D rendering, Cinema 4D, Autodesk Maya, Unreal Engine, Unity, Substance 3D Painter, Houdini, rigging, compositing, digital illustration, design systems, product design, game art, virtual production, AR design, and generative design.

### Games, blockchain, hardware, and data engineering
- Game development: Unity, Unreal Engine, Godot, Cocos Creator, GameMaker, Roblox Studio, Three.js, Babylon.js, WebGL, and game physics.
- Blockchain/Web3: blockchain, Solidity, Ethereum, smart contracts, Web3.js, Ethers.js, Hardhat, Foundry, IPFS, and Hyperledger.
- Hardware/IoT/robotics: Arduino, Raspberry Pi, ESP32, MicroPython, MQTT, ROS, embedded systems, robotics, sensor technology, and industrial automation.
- Data engineering/analytics: Apache Hadoop, Apache Spark, Apache Kafka, Apache Airflow, Databricks, dbt, ETL, data pipelines, data analytics, business intelligence, Power BI, and Tableau.

## Agent workflow
1. Understand the task, users, constraints, and acceptance criteria.
2. Inspect repository files, architecture, git status, current branch, and existing tests.
3. Propose a proportionate implementation plan and identify risks.
4. Implement on a dedicated feature branch; preserve unrelated work.
5. Test and review security, accessibility, performance, responsiveness, and data integrity as applicable.
6. Update documentation and report changed files, commands/tests, outcomes, known limitations, and deployment status.
7. Do not claim a task is complete unless the relevant changes and checks have actually succeeded.

## Project-specific precedence
Repository-specific requirements and explicit user instructions take precedence over generic technology suggestions. In particular, keep each repository's project boundaries, existing architecture, and safety rules intact.
