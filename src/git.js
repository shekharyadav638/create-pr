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

async function getDiff(targetBranch, targetRemote = "origin") {
  const currentBranch = await getCurrentBranch();
  
  // First, fetch the latest from the target remote for the specific branch
  // This ensures the local git repository knows about the branch we want to diff against.
  try {
    await git.fetch(targetRemote, targetBranch);
  } catch (err) {
    console.log(`\n☁️ Branch ${targetBranch} not found on ${targetRemote}. Attempting to push ${currentBranch} to ${targetRemote}/${targetBranch}...`);
    try {
      await git.push(targetRemote, `${currentBranch}:${targetBranch}`, ["-u"]);
    } catch (pushErr) {
      throw new Error(`Failed to push to ${targetRemote}. Please ensure you have write access or push the branch manually: git push ${targetRemote} ${currentBranch}:${targetBranch}\nOriginal error: ${pushErr.message}`);
    }
  }

  const diffTarget = `${targetRemote}/${targetBranch}...HEAD`;
  const diff = await git.diff([diffTarget]);

  if (!diff || diff.trim().length === 0) {
    throw new Error(
      `No diff found between ${diffTarget}. Make sure both branches exist on ${targetRemote} and have diverging commits.`
    );
  }

  return diff;
}

function parseBitbucketUrl(url) {
  if (!url || !url.includes("bitbucket.org")) return null;
  const httpsMatch = url.match(/bitbucket\.org\/([^/]+)\/([^/.]+)/);
  if (httpsMatch) return { workspace: httpsMatch[1], repo: httpsMatch[2] };
  const sshMatch = url.match(/bitbucket\.org:([^/]+)\/([^/.]+)/);
  if (sshMatch) return { workspace: sshMatch[1], repo: sshMatch[2] };
  return null;
}

/**
 * Reads the "origin" and "upstream" remote URLs and extracts the Bitbucket workspace and repo slug.
 * Supports both HTTPS and SSH formats.
 */
async function getRepoInfosFromRemotes() {
  const remotes = await git.getRemotes(true);
  const origin = remotes.find((r) => r.name === "origin");
  const upstream = remotes.find((r) => r.name === "upstream");

  if (!origin || !origin.refs?.fetch) {
    throw new Error("No 'origin' remote found. Add one with: git remote add origin <url>");
  }

  const originInfo = parseBitbucketUrl(origin.refs.fetch);
  if (!originInfo) {
    throw new Error(`Origin remote is not a Bitbucket URL: ${origin.refs.fetch}`);
  }

  let upstreamInfo = null;
  if (upstream && upstream.refs?.fetch) {
    upstreamInfo = parseBitbucketUrl(upstream.refs.fetch);
  }

  return { origin: originInfo, upstream: upstreamInfo };
}

module.exports = { getCurrentBranch, getDiff, getRepoInfosFromRemotes };
