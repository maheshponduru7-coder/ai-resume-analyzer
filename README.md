# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

# AI Resume Analyzer – Frontend

A modern, responsive web application that helps users analyze resumes, evaluate ATS compatibility, identify skill gaps, match job descriptions, and build professional resumes.

## Features

- User registration and login
- Resume upload and analysis
- PDF resume text extraction
- ATS score checker
- Job description matching
- Resume improvement suggestions
- Job recommendations
- Skill gap analysis with learning roadmaps
- Resume version comparison
- Professional resume builder
- Multiple resume templates
- Live resume preview
- Download resume as PDF
- Resume history
- Dashboard analytics

## Technologies Used

- React 19
- JavaScript
- Vite
- Tailwind CSS
- HTML5
- CSS3
- PDF.js
- REST API integration

## Prerequisites

- Node.js
- npm
- AI Resume Analyzer backend running locally

## Installation

### 1. Clone the repository

```bash
git clone YOUR_FRONTEND_GITHUB_REPOSITORY_URL
cd ai-resume-analyzer
```

Replace the placeholder with your actual GitHub repository URL.

### 2. Install dependencies

```bash
npm install
```

### 3. Configure backend connection

Make sure the backend is running at:

`http://localhost:8080`

Check the frontend API configuration and update the backend URL if required.

### 4. Start the development server

```bash
npm run dev
```

Open:

`http://localhost:5173`

## Build

Create a production build:

```bash
npm run build
```

## Lint

Run ESLint:

```bash
npm run lint
```

## Project Structure

```text
ai-resume-analyzer/
├── public/
├── src/
│   ├── components/
│   ├── assets/
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── package.json
├── vite.config.js
└── README.md
```

The exact component organization may vary as the project evolves.

## Backend Repository

The Spring Boot backend is maintained separately.

## Future Improvements

- Enhanced resume analysis
- Improved job matching
- Additional resume templates
- Further UI and accessibility improvements

## Author

Mahesh Ponduru

