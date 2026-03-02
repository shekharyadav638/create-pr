const simpleGit = require("simple-git");

const git = simpleGit();

/**
 * Returns the current checked-out branch name.
 * Throws if HEAD is detached or branch cannot be determined.
 */
async function getCurrentBranch() {
  const branchSummary = await git.branchLocal();
  const current = branchSummary.current;

  if (!current) {
    throw new Error("Could not detect the current git branch. Are you in a git repository?");
  }

  return current;
}

/**
 * Returns the diff between the current HEAD and the target branch on origin.
 * Uses the three-dot syntax so only commits unique to the current branch are included.
 */
async function getDiff(targetBranch) {
  const diffTarget = `origin/${targetBranch}...HEAD`;
  const diff = await git.diff([diffTarget]);

  if (!diff || diff.trim().length === 0) {
    throw new Error(
      `No diff found between ${diffTarget}. Make sure both branches exist on origin and have diverging commits.`
    );
  }

  return diff;
}

/**
 * Reads the "origin" remote URL and extracts the Bitbucket workspace and repo slug.
 * Supports both HTTPS and SSH formats:
 *   https://bitbucket.org/workspace/repo.git
 *   git@bitbucket.org:workspace/repo.git
 */
async function getRepoInfoFromRemote() {
  const remotes = await git.getRemotes(true);
  const origin = remotes.find((r) => r.name === "origin");

  if (!origin || !origin.refs?.fetch) {
    throw new Error("No 'origin' remote found. Add one with: git remote add origin <url>");
  }

  const url = origin.refs.fetch;

  if (!url.includes("bitbucket.org")) {
    throw new Error(`Origin remote is not a Bitbucket URL: ${url}`);
  }

  // HTTPS: https://bitbucket.org/workspace/repo.git
  const httpsMatch = url.match(/bitbucket\.org\/([^/]+)\/([^/.]+)/);
  if (httpsMatch) {
    return { workspace: httpsMatch[1], repo: httpsMatch[2] };
  }

  // SSH: git@bitbucket.org:workspace/repo.git
  const sshMatch = url.match(/bitbucket\.org:([^/]+)\/([^/.]+)/);
  if (sshMatch) {
    return { workspace: sshMatch[1], repo: sshMatch[2] };
  }

  throw new Error(`Could not parse workspace/repo from remote URL: ${url}`);
}

module.exports = { getCurrentBranch, getDiff, getRepoInfoFromRemote };
