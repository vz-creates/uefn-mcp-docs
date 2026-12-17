# UEFN MCP Docs

An unofficial, readable reference for the MCP server that ships with UEFN: its toolsets, every
tool with its parameters and result, the server's own tools, and the skills the editor offers an
AI assistant, for each UEFN release from 42.00 onward, with release-to-release comparison.

## Read it

1. On this repository's page, choose **Code > Download ZIP**, or clone it.
2. Unzip it.
3. Open `index.html` in a browser.

The reader runs entirely from those files: no server, build step or internet connection is
needed. To get a newer release, download the ZIP again.

### In VS Code

1. Download [`vscode/uefn-mcp-docs.vsix`](vscode/uefn-mcp-docs.vsix) from this repository.
2. In VS Code, open the Extensions view, choose **...** > **Install from VSIX...**, and pick the
   file. (Or run `code --install-extension uefn-mcp-docs.vsix`.)
3. Run **UEFN MCP Docs: Open** from the Command Palette.

The first time, the extension downloads the reader with every release (about 10 MB) from this
repository. Each time you open the reader, it checks for a newer reader build or a newer
extension and offers to update, fetching only what changed; **UEFN MCP Docs: Check for
Updates** checks on demand. Your settings in the reader are kept by VS Code.

### Inside the reader

- Pick the release in the top bar. Releases are grouped by major version; type in the menu's
  filter to narrow the list.
- **Changes** compares the release with an older one and marks what was added, modified or
  removed. A modified tool lists what changed: its description (with the words that changed),
  each parameter or result field that was added, removed or changed, its access and annotations.
  The start page and the What's New page count changes across all entries, or only toolsets,
  tools or skills.
- A tool's page shows the arguments for calling it through the server's `call_tool`, its
  parameters and result with types, defaults and allowed values, and its raw schemas.
- Each tool states whether it reads, writes or executes. The filter button next to search hides
  tools by that in the page lists; the filter at the bottom of the navigator narrows the tree the
  same way, or to toolsets, tools, skills, Python toolsets or what changed.
- **Include hidden tools**, in the release menu, adds the toolsets and tools the editor registers
  but the server does not offer. Through 42.40 that was about half of them.
- Keyboard: `S` (or `Ctrl+K`, `Cmd+K` on a Mac) searches, `F` focuses the navigator filter, `Esc`
  closes search, a menu or the filter, and `H` lists all shortcuts.
- Search letters can be spread out (`gle` finds `GetLogEntries`); choose **Descriptions** to find
  words in what tools do. Turn on **Exact**, or put a name in quotes, for a strict lookup.
- A page notes when its entry was added and in which releases it changed, and, when you read an
  older release, the release that removes it. Your settings are remembered in your browser only.

## Disclaimer

- This is not affiliated with, endorsed by, sponsored by or connected to Epic Games, Inc.
  Fortnite, Unreal Engine and UEFN are trademarks or registered trademarks of Epic Games, Inc. in
  the United States and elsewhere.
- The names, descriptions, schemas and skill instructions are reported by UEFN and remain Epic's.
  They are reformatted here for reading and comparing. The labels and explanations around them are
  written for this reader.
- This repository is a set of static files, not a hosted service or a commercial offering. It
  collects no data, sets no cookies, and loads nothing from other sites.
- Provided as is, without warranty of any kind. What your own UEFN install reports is the
  authority; check it before relying on anything here.

## Feedback

Found a problem or have a suggestion? Open an issue on this repository.
