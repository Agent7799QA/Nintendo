# Nintendo 3DS — development rules

1. **Never modify the original Figma file** `or24v6XvbkDh57DH6E1jqi`. Only `JhR9nG7WtwFf4X34EdBsQt` (Development) is editable for this workflow.
2. Retain the author's informational content. Add only demonstrably missing facts; never replace existing paragraphs merely to shorten them.
3. Preserve local Figma components, variants, images, and interactive states.
4. Do not write to Figma automatically on plugin start. Always run Analyze first, require manual Integrate, and keep an undo path.
5. Never silently remove content. Treat text supplied by the author as the source. Place missing text in identifiable new frames.
6. No external Figma MCP required for plugin operation. Do not require paid Figma plan features or remote runtimes.
7. Use GitHub `origin` to synchronize from chat and local Codex/PyCharm; don't claim local machine files changed from a cloud connector.
8. Run `node --test tests/*.test.mjs` and review Figma screenshots before merging.
9. Dates in commit messages: date and weekday, e.g. `2026-11-15 Sunday — …`.
10. Protect Figma file and design assets: do not commit raw Figma exports or copyrighted game imagery unless the user explicitly approves.
