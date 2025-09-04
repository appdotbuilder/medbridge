MedBridge - Medicine Redistribution Platform

Connecting people who have unused medications with those who need them most.

A secure platform enabling safe redistribution of unused prescription medications from donors to recipients, verified by licensed pharmacists.
🚨 Legal Notice
Educational/development purposes only. Consult healthcare professionals and legal experts before production use.
🚀 Quick Start
Prerequisites

Node.js (v16+)
PostgreSQL (v12+)
AWS account (S3)
SendGrid account

Installation
bash# Clone and install
git clone https://github.com/yourusername/medbridge.git
cd medbridge
npm install
cd client && npm install && cd ..

# Environment setup
cp .env.example .env
# Edit .env with your database, AWS, SendGrid configs

# Database setup
createdb medbridge
npm run db:migrate

# Start development
npm run server    # Backend (port 5000)
npm start        # Frontend (port 3000)
🏗️ Tech Stack

Frontend: React, Material-UI, Socket.io
Backend: Node.js, Express, PostgreSQL, JWT
Storage: AWS S3, SendGrid

📁 Structure
medbridge/
├── client/         # React frontend
├── server/         # Node.js backend
├── database/       # Migrations & seeds
└── docs/          # Documentation
🔑 Key Features

Secure user registration (donors/recipients/pharmacists)
Photo-based medication listing with NDC codes
Pharmacist verification workflow
Location-based matching
Secure in-app messaging
Compliance audit trails

🧪 Testing
bashnpm test                    # Backend tests
cd client && npm test       # Frontend tests
npm run test:coverage      # Full coverage
🚀 Deployment
bash# Build
cd client && npm run build

# Heroku deployment
heroku create medbridge-app
heroku addons:create heroku-postgresql:hobby-dev
git push heroku main
👥 User Roles

Donors: List medications, communicate with recipients
Recipients: Search and request medications
Pharmacists: Verify medication safety and authenticity

🤝 Contributing

Fork repo
Create feature branch
Follow ESLint rules
Write tests
Submit PR

📈 MVP Goals

500+ users in 6 months
100+ successful transfers
Zero safety incidents
90%+ satisfaction

📞 Contact

Email: support@medbridge.com
Issues: GitHub Issues

📄 License
MIT License - See LICENSE.md

⚠️ Disclaimer: Educational platform only. Consult healthcare professionals before medication decisions.
