# lazypull

CLI tool that creates Bitbucket pull requests with AI-generated titles and descriptions from your git diff.

## Features

- AI-generated PR title and description — no writing needed
- Automatically targets `upstream` if present, falls back to `origin`
- Pushes your branch to the target remote if it doesn't exist there yet
- Works with both HTTPS and SSH Bitbucket remotes

## Installation

```bash
npm install -g lazypull
```

## Configuration

Create `~/.lazypull` (recommended) or a `.env` in your project root:

```env
BITBUCKET_USERNAME=your-email@example.com
BITBUCKET_APP_PASSWORD=your-app-password
```

**Bitbucket App Password** — generate one at: Bitbucket → Personal Settings → App passwords. Required scopes: `Repositories: Read & Write`, `Pull requests: Read & Write`.

AI works out of the box — no API key needed.

## Usage

```bash
# From inside any git repo:
create-pr <target-branch>

# Examples:
create-pr main
create-pr develop
```

The tool will:
1. Detect whether `upstream` or `origin` is the target remote
2. Push your current branch to that remote (creating it if needed)
3. Generate a PR title and description from the diff using AI
4. Create the pull request on Bitbucket

## License

MIT
