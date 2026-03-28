import { defineConfig } from 'vite';

const defaultRepoName = 'SoftwareEngineerInterviewPrep';

export default defineConfig(({ mode }) => {
  const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? defaultRepoName;

  return {
    base: mode === 'development' ? '/' : `/${repoName}/`,
  };
});
