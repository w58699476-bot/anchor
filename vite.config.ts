import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function gitCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'dev'
  }
}

function githubRepo(): string {
  try {
    const url = execSync('git remote get-url origin').toString().trim()
    const m = url.match(/github\.com[:/]([^/]+(?:\/[^/]+)?)(?:\.git)?$/)
    return m ? m[1] : 'w58699476-bot/anchor'
  } catch {
    return 'w58699476-bot/anchor'
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __APP_COMMIT__: JSON.stringify(gitCommit()),
    __GITHUB_REPO__: JSON.stringify(githubRepo()),
  },
})
