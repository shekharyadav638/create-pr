const simpleGit = require("simple-git");

const git = simpleGit();

async function getCurrentBranch() {
  const branchSummary = await git.branchLocal();
  const current = branchSummary.current;

  if (!current) {
    throw new Error("Could not detect the current git branch. Are you in a git repository?");
  }

  return current;
}

async function getDiff(targetBranch, targetRemote = "origin") {
  try {
    await git.fetch(targetRemote, targetBranch);
  } catch (err) {
    throw new Error(
      `Could not fetch ${targetRemote}/${targetBranch}. Make sure the target branch exists on ${targetRemote}.\nOriginal error: ${err.message}`
    );
  }

  const diffTarget = `${targetRemote}/${targetBranch}...HEAD`;
  const diff = await git.diff([diffTarget]);

  if (!diff || diff.trim().length === 0) {
    throw new Error(
      `No diff found between ${diffTarget}. Make sure your branch has commits that diverge from ${targetRemote}/${targetBranch}.`
    );
  }

  return diff;
}

// Pushes branch to remote, creating it there if it doesn't exist yet.
async function pushBranch(branch, remote) {
  await git.push(remote, `${branch}:${branch}`, ["--set-upstream"]);
}

function parseBitbucketUrl(url) {
  if (!url || !url.includes("bitbucket.org")) return null;
  const httpsMatch = url.match(/bitbucket\.org\/([^/]+)\/([^/.]+)/);
  if (httpsMatch) return { workspace: httpsMatch[1], repo: httpsMatch[2] };
  const sshMatch = url.match(/bitbucket\.org:([^/]+)\/([^/.]+)/);
  if (sshMatch) return { workspace: sshMatch[1], repo: sshMatch[2] };
  return null;
}

async function getRepoInfosFromRemotes() {
  const remotes = await git.getRemotes(true);
  const origin = remotes.find((r) => r.name === "origin");
  const upstream = remotes.find((r) => r.name === "upstream");

  if (!origin || !origin.refs?.fetch) {
    throw new Error("No 'origin' remote found. Add one with: git remote add origin <url>");
  }

  const originInfo = parseBitbucketUrl(origin.refs.fetch);
  if (!originInfo) {
    throw new Error(
      `This tool only works with Bitbucket repositories.\nDetected remote: ${origin.refs.fetch}`
    );
  }

  let upstreamInfo = null;
  if (upstream && upstream.refs?.fetch) {
    upstreamInfo = parseBitbucketUrl(upstream.refs.fetch);
  }

  return { origin: originInfo, upstream: upstreamInfo };
}

module.exports = { getCurrentBranch, getDiff, pushBranch, getRepoInfosFromRemotes };
