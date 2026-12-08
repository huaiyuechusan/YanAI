const DEFAULT_GITHUB_REPO = 'huaiyuechusan/YanAI'
const githubRepo = (process.env.NEXT_PUBLIC_GITHUB_REPO || DEFAULT_GITHUB_REPO).trim() || DEFAULT_GITHUB_REPO

const webConfig = {
    apiUrl: process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8000' : '',
    appVersion: process.env.NEXT_PUBLIC_APP_VERSION || '0.0.0',
    githubRepo,
    githubUrl: `https://github.com/${githubRepo}`,
}

export default webConfig
