const axios = require("axios");

const BB_API = "https://api.bitbucket.org/2.0";

/**
 * Creates a pull request on Bitbucket Cloud.
 * Returns the full API response data including the PR URL.
 */
async function createBitbucketPR(sourceBranch, targetBranch, title, description, targetRepo, sourceRepo) {
  const { BITBUCKET_USERNAME, BITBUCKET_APP_PASSWORD } = process.env;

  if (!BITBUCKET_USERNAME || !BITBUCKET_APP_PASSWORD) {
    throw new Error("BITBUCKET_USERNAME and BITBUCKET_APP_PASSWORD must be set in .env");
  }

  const url = `${BB_API}/repositories/${targetRepo.workspace}/${targetRepo.repo}/pullrequests`;

  const { data } = await axios.post(
    url,
    {
      title,
      description,
      source: { 
        branch: { name: sourceBranch },
        repository: { full_name: `${sourceRepo.workspace}/${sourceRepo.repo}` }
      },
      destination: { branch: { name: targetBranch } },
      close_source_branch: false,
    },
    {
      auth: {
        username: BITBUCKET_USERNAME,
        password: BITBUCKET_APP_PASSWORD,
      },
      headers: { "Content-Type": "application/json" },
    }
  );

  return data;
}

module.exports = { createBitbucketPR };
