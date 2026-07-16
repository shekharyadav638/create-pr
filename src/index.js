#!/usr/bin/env node

const path = require("path");
const { Command } = require("commander");
const dotenv = require("dotenv");
const { getCurrentBranch, getDiff, pushBranch, getRepoInfosFromRemotes } = require("./git");
const { generatePRContent } = require("./ai");
const { createBitbucketPR } = require("./bitbucket");

// Load config in priority order: project .env > ~/.lazypull > package dir .env
dotenv.config();
dotenv.config({ path: path.resolve(require("os").homedir(), ".lazypull"), override: false });
dotenv.config({ path: path.resolve(__dirname, "..", ".env"), override: false });

const program = new Command();

program
  .name("create-pr")
  .description("Create a Bitbucket PR with an AI-generated title and description")
  .version("1.0.0")
  .argument("<target-branch>", "The branch to merge into (e.g. main, develop)")
  .action(async (targetBranch) => {
    try {
      // 1. Detect current branch and repo info
      console.log("⏳ Detecting current branch and repositories...");
      const sourceBranch = await getCurrentBranch();
      const repos = await getRepoInfosFromRemotes();

      // Always prefer upstream as the target; fall back to origin
      const targetRemote = repos.upstream ? "upstream" : "origin";
      const repo = repos.upstream || repos.origin;

      console.log(`   Branch:  ${sourceBranch}`);
      console.log(`   Remote:  ${targetRemote} (${repo.workspace}/${repo.repo})`);

      // 2. Ensure source branch exists on the target remote, pushing if needed
      console.log(`⏳ Pushing ${sourceBranch} to ${targetRemote}...`);
      try {
        await pushBranch(sourceBranch, targetRemote);
        console.log(`   Pushed ${sourceBranch} → ${targetRemote}`);
      } catch (pushErr) {
        // Already up to date is fine; any other error is real
        if (!pushErr.message.includes("Everything up-to-date") &&
            !pushErr.message.includes("up to date")) {
          throw new Error(`Failed to push ${sourceBranch} to ${targetRemote}: ${pushErr.message}`);
        }
        console.log(`   Already up to date on ${targetRemote}`);
      }

      // 3. Get the diff against the target branch
      console.log(`⏳ Fetching diff against ${targetRemote}/${targetBranch}...`);
      const diff = await getDiff(targetBranch, targetRemote);
      console.log(`   Diff size: ${diff.length} characters`);

      // 4. Generate PR content via AI
      console.log("⏳ Generating PR title & description with AI...");
      const { summary, description } = await generatePRContent(diff);

      const title = `${sourceBranch}: ${summary}`;
      console.log(`   Title: ${title}`);

      // 5. Create the PR on Bitbucket (source and target both on the same repo)
      console.log("⏳ Creating pull request on Bitbucket...");
      const pr = await createBitbucketPR(sourceBranch, targetBranch, title, description, repo, repo);

      const prUrl = pr.links?.html?.href || pr.links?.self?.href || "(URL not available)";
      console.log("\n✔ PR created successfully");
      console.log(`🔗 ${prUrl}`);
    } catch (err) {
      if (err.response) {
        console.error(`\n✖ API error (${err.response.status}):`, JSON.stringify(err.response.data, null, 2));
      } else {
        console.error(`\n✖ ${err.message}`);
      }
      process.exit(1);
    }
  });

program.parse();
