#!/usr/bin/env node

const path = require("path");
const { Command } = require("commander");
const dotenv = require("dotenv");
const { getCurrentBranch, getDiff, getRepoInfoFromRemote } = require("./git");
const { generatePRContent } = require("./ai");
const { createBitbucketPR } = require("./bitbucket");

// Load .env from the tool's install directory (fallback) and the current working directory
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });
dotenv.config(); // also pick up .env in cwd if present

const program = new Command();

program
  .name("create-pr")
  .description("Create a Bitbucket PR with an AI-generated title and description")
  .version("1.0.0")
  .argument("<target-branch>", "The branch to merge into (e.g. main, develop)")
  .action(async (targetBranch) => {
    try {
      // 1. Detect current branch and repo info from origin remote
      console.log("⏳ Detecting current branch and repository...");
      const sourceBranch = await getCurrentBranch();
      const { workspace, repo } = await getRepoInfoFromRemote();
      console.log(`   Branch: ${sourceBranch}`);
      console.log(`   Repo:   ${workspace}/${repo}`);

      // 2. Get the diff against the target branch
      console.log(`⏳ Fetching diff against origin/${targetBranch}...`);
      const diff = await getDiff(targetBranch);
      console.log(`   Diff size: ${diff.length} characters`);

      // 3. Generate PR content via AI
      console.log("⏳ Generating PR title & description with AI...");
      const { summary, description } = await generatePRContent(diff);

      // Build the title in the required format: <branch-name>: <summary>
      const title = `${sourceBranch}: ${summary}`;
      console.log(`   Title: ${title}`);

      // 4. Create the PR on Bitbucket
      console.log("⏳ Creating pull request on Bitbucket...");
      const pr = await createBitbucketPR(sourceBranch, targetBranch, title, description, { workspace, repo });

      const prUrl = pr.links?.html?.href || pr.links?.self?.href || "(URL not available)";
      console.log("\n✔ PR created successfully");
      console.log(`🔗 ${prUrl}`);
    } catch (err) {
      // Surface Axios errors clearly
      if (err.response) {
        console.error(`\n✖ API error (${err.response.status}):`, JSON.stringify(err.response.data, null, 2));
      } else {
        console.error(`\n✖ ${err.message}`);
      }
      process.exit(1);
    }
  });

program.parse();
