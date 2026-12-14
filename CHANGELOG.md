# Changelog

## Unreleased

- **“Comments on code that’s no longer in this PR” folds like a file** ([#28](https://github.com/stefan-schweiger/pr-review/issues/28)): its chevron folds it to one line with the count, so the comments needn’t fill the screen before the first file. It stays folded, and going to one of its comments (from the comments panel or the file tree) unfolds it.

### Fixes

- **Long comments in the comments panel have their Show more again.** When the panel opened on Claude (as it does now for a pull request you left that way), the comments behind it were measured while hidden, so a long one was cut off with no way to read the rest. It’s also measured again as you resize the panel.

## 0.6.1

### Fixes

- **The “Your Claude login has expired” card goes once you’ve logged in and asked again.** When Claude Code failed a turn but kept running, the card stayed above the box even after the next answer came through.

## 0.6.0

- **Submit review, Commit changes and Merge close as you confirm** ([#25](https://github.com/stefan-schweiger/pr-review/issues/25)), so you can go on reading while GitHub answers. The button that opened the dialog shows what’s happening (“Submitting review…”) until it’s done, then a short notice says so, with View on GitHub. If it fails, the error shows under the header with a button that opens the dialog again, with your summary, verdict or commit message as you left them. Sync and Update branch in Merge still keep the dialog open.
- **Each pull request opens as you left it** ([#20](https://github.com/stefan-schweiger/pr-review/issues/20)): Split or Unified, Changed or All files, the side panels, the comments’ filter and order, and the Overview or Files. A pull request opened for the first time starts with the choices you made last, on the Overview.
- **Sort the comments panel** ([#19](https://github.com/stefan-schweiger/pr-review/issues/19)): the button beside the filter button sorts by Oldest first, Newest first, or File and line (as before).

### Fixes

- **Hide viewed hides a file you mark viewed every time** ([#26](https://github.com/stefan-schweiger/pr-review/issues/26)). The file you last went to (from the file tree, J and K, a comment or Claude’s answer) stayed listed, folded, while the others went away.
- **Claude’s answer shows when it offers choices** ([#23](https://github.com/stefan-schweiger/pr-review/issues/23)). When Claude wrote its answer only in its thinking, the app showed “[Ended turn with no further output]” in its place; it now shows the answer, as Claude Desktop does, and never that line. Claude is also told plainly that only the text it writes is shown, so it writes its answer out after offering choices. What a choice sends wraps to three lines, all of it in the tooltip.
- **Claude Code’s errors say what to do** ([#27](https://github.com/stefan-schweiger/pr-review/issues/27)). When Claude Code can’t answer, the answer shows its error rather than taking it for Claude’s words, and the error no longer turns into “Claude Code stopped with exit code 1.” An expired login says so, with **Log in** (it runs `claude auth login` in your terminal) and **Ask again**; a usage limit says when it resets, in Claude Code’s words.
- **A subagent’s report stays in Claude’s answer** ([#24](https://github.com/stefan-schweiger/pr-review/issues/24)), listed under what Claude did as “A subagent reported back”, instead of showing as a message you sent and cutting the answer in two. The same goes for a message from another Claude session.
- **Commit changes lists many files in full** ([#22](https://github.com/stefan-schweiger/pr-review/issues/22)): the list scrolls instead of squashing each path.

## 0.5.0

- **Expand all and Collapse all** in the header of the Files and Search panels open or fold every folder of the file tree, or every search result, at once ([#18](https://github.com/stefan-schweiger/pr-review/issues/18)). In All files, Expand all opens the folders with changes, as the tree starts: all of them would list the whole repository. In Search they take the place of the Expand all / Collapse all text beside the results count.
- **Ask Claude in a file’s menu** (its ⋯ button, a right-click in the file tree, the file tab’s menu) puts the file over the Claude box for your next question ([#6](https://github.com/stefan-schweiger/pr-review/issues/6)).
- **+ on a line GitHub can’t take a comment on** (in Local changes, or an unchanged line you expanded) opens Ask Claude straight away, instead of a warning, and is blue there rather than its usual colour ([#14](https://github.com/stefan-schweiger/pr-review/issues/14)). A question about lines in Local changes gives Claude the code as it is in your checkout, and its marker shows there.
- **Right-click in a text box** shows the spelling suggestions and Add to Dictionary on a misspelled word, then Cut, Copy, Paste and Select All; on selected text elsewhere, Copy ([#17](https://github.com/stefan-schweiger/pr-review/issues/17)).
- **Claude replies in a review thread, and resolves it, with your review** ([#7](https://github.com/stefan-schweiger/pr-review/issues/7), [#8](https://github.com/stefan-schweiger/pr-review/issues/8)). Asked to reply (“reply Fixed in abc123”), Claude drafts a reply in that thread, where it shows marked “Draft reply · from Claude” with Edit and Delete. Asked to resolve a thread, or after you accept its offer to when a thread looks done, it marks the thread, which says so, with **Don’t resolve** to take it back. Submit review lists both, puts the replies in the review, in their threads, and resolves the marked threads once the review is submitted; with nothing else to submit, it only resolves them. Before, a reply Claude wrote became a new comment on the line, and so a second thread. Other agents can do the same through the MCP server’s new `add_reply` and `resolve_thread` tools.

- **The Claude icon’s sparkle shows what Claude is doing** ([#4](https://github.com/stefan-schweiger/pr-review/issues/4)): it turns and pulses in the accent colour while Claude works (with Reduce motion it only fades), and stays in that colour once Claude has answered, until you open the conversation. The spinner over the icon’s corner is gone.
- **Modes for Claude, as in VS Code: Manual, Edit automatically, Plan and Auto.** Chosen under the Claude box for each pull request’s conversation (⇧⇥ switches), with the default in Settings › Claude. What Claude asks to do shows in the conversation, with Allow and Deny: a command and what it’s for, a file to change, or its plan, which you approve with the mode to go on in. While you review, Claude never changes files, whatever the mode, but can run commands to check something; while you contribute, it edits, commits and pushes as the mode allows. Force-pushing, `gh api` and posting reviews or comments to GitHub stay refused in every mode. Before, Claude had a fixed list of what it may do, and anything else was refused without asking you.
- **Start the Claude conversation over, or go on in a Claude Code session.** The ⋯ menu in the Claude panel’s title has **New Conversation**: the next question starts a new session, and the old one stays in Claude Code. **Continue a Claude Code Session…** lists this repository’s sessions, from your clone and its worktrees: **Continue** goes on in a session itself, **Fork** in a copy that leaves it as it was. Opening the conversation in Claude Desktop or Claude Code moved into the same menu.
- **Claude always answers first.** When an answer leads to something Claude could do in PR Review, it offers it afterwards as the action itself: “Add as a review comment”, “Add as a reply”, “Resolve the thread”, and while you contribute, “Make this change”. It no longer asks whether to answer in the chat or as a comment, also in a long conversation whose earlier answers did (which Claude tended to copy), and its choices have an × to put them away instead of a “No”.
- While a pull request is being checked out, the icons in the side strips no longer show spinners: the panels show skeletons, now the Comments panel too.

### Fixes

- Marking a file as viewed, or collapsing it, while scrolled into it left you as far down as you were: somewhere in the middle of the files below. Its header now goes back to the top, with the next file right under it.
- Text typed in the Claude box and not sent yet was lost when the panel closed or the Overview took the files’ place. It now stays, for each pull request, until it’s sent or cleared ([#12](https://github.com/stefan-schweiger/pr-review/issues/12)).
- Comment boxes only grew when you pressed Enter, so a long reply scrolled and its first line was cut off. They now grow with what you type, wrapped lines too: replies and the Overview’s comment up to about 5 lines, new comments and edits up to 14, and only then scroll ([#16](https://github.com/stefan-schweiger/pr-review/issues/16)).
- + on a line without comments yet opened the comment editor without the cursor in it.
- In a narrow comment editor, the hint beside the buttons was squeezed to a few words per line. The buttons now go under it.

## 0.4.0

- **Review or contribute**, switched in the middle of the header (where Overview · Files · Commits used to be). Review uses PR Review’s own worktree, detached at the latest push and updated with every push; Claude can read the code and suggests changes as review comments. Contribute checks out the pull request’s branch (in your own worktree, if it’s already checked out there): you edit files in your editor or ask Claude (which commits and pushes only when you ask it to), and a bar below the title shows the branch, uncommitted files, unpushed commits and new commits on GitHub, with **Local changes**, **Discard**, **Commit…** (and push) and **Pull**/**Push**. Pushing is never forced, and only offered when you can push to the branch. Your own pull requests start in Contribute, others in Review, and PR Review remembers what you chose. Switching explains first what changes; “Don’t explain this again” turns that off (Settings › General turns it back on). It all works without Claude: edits you make in your editor show as they happen.
- **Local changes** in the Changes picker shows what changed in the checkout since the latest push: commits not pushed, edits and new files. A file’s ⋯ menu has **Discard Changes…** In All changes, which is the latest push, a file you edited says **Edited locally** and leads there.
- The Comments panel’s go-to-code button is gone: a comment’s file name and line go to the code.
- The Claude conversation goes on when contributing moves the pull request to your own checkout, and under the box an eye or a branch says whether Claude can change files.
- **What Claude runs in the background shows in the chat.** When Claude starts an agent or a command in the background, it shows under Claude’s answer with a spinner until it’s done, and the Claude icon keeps spinning. What Claude says once it’s done is added to that answer, with the step in “what it did”. Before, the answer looked finished and what Claude said afterwards never showed. PR Review also keeps its Claude Code running while there’s work in the background, instead of ending it (and the work) after a minute.

### Fixes

- When Claude offered choices like “Yes, add a reply” and “No”, it sometimes put its answer only in what a choice would send, and said no more than that it had put buttons under its answer. Claude now writes its whole answer first, including what a comment would say, and nothing after the choices.
- The context ring under the Claude box measured against 200k tokens until Claude had answered in the app, so a conversation looked nearly full when the model holds 1M. It now uses the chosen model’s own context size as Claude Code gives it for your account, and the model menu shows it (“Opus 5.5 · … · 1M context”).
- To list the models Claude Code offers, PR Review ran it in your home folder, which it looked through, so macOS asked to let PR Review into Documents, Desktop or Google Drive. It now runs in an empty folder of its own.

## 0.3.2

- **A file’s header in the diffs stays on one line.** A long path no longer wraps: its folders give way from the left (“…CommandHandling/Properties/launchSettings.json”), so the file name and the folders nearest it stay in view, and the full path is in the tooltip.

### Fixes

- A file with one review thread said “1 threads” in its header.
- The middle column could get a second scrollbar beside the diffs’ own, depending on where review threads sat and how big the window was, and going to a line or a file (j, k, n, p) then scrolled the whole column, tab bar and all. The hidden labels of the reply boxes were placed outside the diffs’ scrolling area; they now stay inside it, and the column itself never scrolls ([#3](https://github.com/stefan-schweiger/pr-review/issues/3)).

## 0.3.1

- **Settings › General lists the repositories found**, each with the clone its pull requests are checked out from, so a folder picked one level off shows at a glance. "Folders with your clones" also takes a clone itself (the folder holding it was meant, but the clone now just works), and `~/` in it and in "Worktree folder" means your home folder. The worktree folder's placeholder reads as a hint, and its explanation shows where one of your own clones' pull requests would go.
- **The views moved into a strip of icons on the left**, as in VS Code: Overview, Files, Search and Commits, and Settings at its foot. The Overview and the commits take the place of the file tree and the diffs. A matching strip on the right holds what goes with each: the pull request's details beside the Overview (open by default, in a narrower panel that keeps its own width, with failing checks or conflicts on its icon), the comments and Claude beside the files, nothing beside the commits. Both strips are there while a pull request is still loading, with a spinner on what isn't ready yet. The header's Overview · Files · Commits switch is gone, and its buttons follow the view.

### Fixes

- With a worktree folder set, pull requests with the same number from two repositories both went to `<folder>/wt-pr-123`, and the second couldn't be checked out. They now go to `<folder>/<owner>/<repo>/pr-123`; one already in `wt-pr-123` keeps being used.
- With a repository's clone set to a folder inside it (picked by hand, or found that way when "Folders with your clones" listed the clone itself), the file list was right but every file showed "No textual changes", because git read the files' paths from that folder. The app now always uses the clone's top folder, and corrects a setting saved that way when you next open one of its pull requests.
- All changes listed the files by their full path as text, so a file in a folder could come before that folder's subfolders (code/deploy.sh before code/Api/…), unlike the file tree. The diffs, j and k, n and p, and the Comments panel now follow the tree's order: at each level folders first, then files.
- In the Comments panel, an outdated comment the app had to place by a best guess had a yellow border with nothing saying why. Its header now says so too (“Best guess”, “≈ 85%”, “AI-matched”), with what it means and how to check it in the tooltip, as the card in the diff does.

## 0.3.0

Ask Claude and the MCP server were built by @nima-bard ([their branch](https://github.com/nima-bard/pr-review/tree/feature/agents)). Thank you!

### Ask Claude

- **Optional**: Claude is off until you turn it on in Settings › Claude, and runs as your own Claude Code, signed in as you are. Then the Files view gets a **Claude** icon on its right edge, beside Comments: it shows the conversation, and the button at the top of the Claude panel opens the session in **Claude Desktop** or **Claude Code**.
- **One side panel** in the Files view, in place of the Conversations panel: it shows the review comments, each with a link to its line, or the conversation with Claude. As in VS Code, a strip of icons runs down each side of the Files view: **Files** and **Search** on the left, **Comments** (with how many threads are unresolved) and **Claude** on the right. An icon shows its view in the panel on that side, and the one that's showing hides the panel again (⌘B and ⇧⌘C do too; ⇧⌘A goes straight to Claude). Opening the pull request in Claude Desktop or Claude Code is in the Claude panel's title.
- **One Claude Code session per pull request, and it is the conversation.** Questions about a line and what you type in the side panel go into it, and it opens in Claude Desktop or Claude Code, named “PR #12 · title”, the same session every time. What you ask there shows in the app too, as it happens. PR Review keeps no copy of the conversation: it reads it from the session, and keeps only which session it is, in the worktree’s git folder (never committed, and removed with the worktree).
- **Ask about a line**: the comment editor has **Comment | Ask Claude** (or start with `/ask` or `/claude`). The question goes to Claude with the lines and the comments on them; the line gets a marker that opens the answer in the conversation, with Go to line and the comments Claude added. Comments Claude writes go into your review as drafts on the lines, marked “from Claude”, not on GitHub: edit or delete them like your own. The marker’s × removes it for good.
- **A conversation like Claude Desktop’s**: your messages on the right, Claude’s answers on the left, each with how long Claude worked (counting up while it answers). You type in a box that grows as you write; **Enter** sends, **Shift+Enter** starts a new line.
- **Claude knows what you’re looking at**: lines you select in the diff (by their numbers, or as text), or the review thread you click into or go to, show under the box (always with their line numbers, and a selected word's columns), and your next question is about them, with the code and the comments on those lines (and, for a word or name you select on a line, what you selected). A selected thread is highlighted until you click elsewhere in the code. With nothing selected, a file open in its own tab is what you ask about. × asks about the whole pull request instead.
- **Ask Claude about a review thread**: every thread has **Ask Claude** under its reply box. The conversation opens with the thread shown over the box (× removes it), and your question goes with the whole thread and its code. Your message links back to the thread.
- **Model, effort and context** under the box, as in Claude Desktop (“Opus 5.5 Extra ◔”): the model and the effort are separate buttons, and a ring shows how full the conversation’s context is. Each pull request’s conversation can choose its own model and effort, from the models your Claude Code offers and the effort levels each supports. Settings › Claude has the default (Opus 5.5, Fable 5.2 and Haiku 5.5 to choose from when Claude Code’s list can’t be read). A change applies from the next question.
- **Short prompts**: how to work with PR Review is given to Claude once, as part of its system prompt, so each question in the session (and in Claude Desktop) is just what you asked and the lines it’s about. Claude hands wide searches to a subagent and keeps its answers short.
- **Claude offers the next step as buttons**: when an answer leads to one thing Claude could do here (a review comment, marking files as viewed, showing something), it ends with a short question and numbered choices under the answer, as Claude Desktop asks, like **Yes, leave a comment** and **No** (1, 2… choose too). A choice sends its prompt back as your next question, about the same lines; **No** puts the buttons away.
- **Ask while Claude is still answering**: your question waits in the same session and Claude takes it next. Claude stays ready for a minute after its last answer, so the next question is quick.
- **One place answers at a time**: while Claude is answering in Claude Desktop, a question from the app waits and goes as soon as Desktop is done. While Claude Code has the session open in a terminal, the conversation asks: **OK** closes Claude Code there and sends your question (Open in Claude Code picks the session up again), **Cancel** drops it, and a new question replaces it. Desktop shows what was asked in the app when it opens the session again (⌘R in Desktop reloads it).
- **Ask Claude to do things in the app**: “mark all the Kusto files as viewed”, “show me where the new script is added”, “find where `retryPolicy` is used”. Claude ticks the Viewed checkboxes, opens the file at the line, a review thread or a draft, or opens Find in files with the search, and says what it did.
- Drafts show as they’ll read on GitHub: Markdown, with ```` ```suggestion```` blocks as a suggested change (the current lines and their replacement).
- **An MCP server** in the app (127.0.0.1, with a token) lets any MCP client read the pull requests open in PR Review, add, change or delete its own draft comments, search the code, mark files as viewed and show things in the app. **Connect Claude Code** registers it for Claude Code and Claude Desktop’s Code tab; **Copy settings** gives the configuration for other clients. Nothing can post, resolve or merge on GitHub through it.

### Reviewing and worktrees

- **Your pull request tabs in the Dock menu:** right-click PR Review's icon in the Dock to switch to any open pull request (the one in front is ticked), or open a new tab. A popped-out pull request's window is named after it, so macOS lists it there and in the Window menu too.
- **Clean up worktrees of merged and closed pull requests**, now including your own worktrees that have the pull request's branch checked out (the branch stays) and ones whose pull request is open in a tab (the tab closes). Clean up removes them all, or remove them one at a time. Worktrees that would lose something are listed too, labelled (Uncommitted changes, Commits on no branch, Locked), with Force remove for the first two.
- A merged or closed pull request shows a **banner offering to remove its worktree** and close the tab.
- The clean-up on the New tab checks again whenever you come back to it or close a pull request's tab.
- **Filters in All pull requests suggest as you type**, like github.com: people with their avatars (and @me) for Author, Reviewers and Assignee, the repository's labels with their colours, and the Review and Sort choices in words. Pick with the mouse or ↑ ↓ and Enter, or press Enter to filter by what you typed.
- Resolving a conversation collapses it, and unresolving one opens it again.
- A file’s sideways scrollbar stays at the bottom of the window while the file is on screen, so you can scroll long lines in the middle of a big file without going to its end first.

### Smaller changes

- The **Overview · Files · Commits** switch stays in the middle of the header, so it doesn’t move when you switch.
- **Split | Unified** sits at the right end of the file tabs, and is in the View menu with the panels and word wrap, in place of the header’s ⚙ menu.
- The pull request lists show each author’s avatar.
- **Slate** theme: primary buttons in Hydra's pink.

### Fixes

- A pull request could stay on “Opening pull request…” until it next changed on GitHub: in a window reopened from the Dock after you closed the last one (#1), when popped out into its own window, or when opened again while it was open in another window.
- Filter menus in All pull requests stayed open when you opened another one or clicked elsewhere.
- In a collapsed conversation the text sat a little higher than the arrow and buttons beside it.
- After you resolved a conversation, “Unresolve conversation” only appeared once the pull request next synced with GitHub.
- Your draft comments showed your initials instead of your GitHub profile picture.
- In a narrow column a draft comment’s header broke “Line 5” over two lines and cut off its labels.
- Dragging over lines (the line numbers, or the “+” as on github.com) only highlighted the lines you’d picked once you let go. They now light up as you drag.
- Going to a comment or line in a file you’d marked as viewed showed the folded file; it now unfolds it.
- Marking several files as viewed stopped at the first one GitHub refused and put all of them back. GitHub’s passing errors are now tried again, and only the files it still refuses stay unmarked.
- On a pull request you wrote, in a big checkout, the app could quit with “too many open files” when watching your edits failed. It now checks for edits every few seconds instead.
- Submit review showed each comment’s raw Markdown, and a long file path ran under the Show button and off the dialog. Comments now read as they will on GitHub, and paths are cut from the left so the file name stays.
- The file tree, folded threads and the Overview’s threads previewed a comment by its first raw line (“### **Severity**…”); they now show its text.
- A suggested change in a posted comment showed as a padded table in a text font, without its indentation. It now reads like the one on drafts: code font, indentation kept, − and + beside the lines.

## 0.2.0

### Act on pull requests

- **Merge** from the app, with the same rules as github.com: required checks and reviews, conflicts and an out-of-date branch (with Update branch), the merge methods the repository allows, and the commit title and description GitHub proposes for each, which you can edit. You can delete the branch afterwards, turn on auto-merge, use the merge queue, or bypass the rules where you're allowed to. It only merges the commit you've seen in the app.
- **Request reviews** with a picker like GitHub's: suggestions, everyone with access and teams. Untick someone to withdraw the request.
- **Close and reopen** pull requests (with a comment, if you've typed one), and switch between **draft and ready for review**.

### Quick actions

- Your own commands for a pull request or one of its files, like `claude --model opus "/code-review $PR_NUMBER"` or `npm test`. They run in the pull request's worktree with its details in environment variables (`PR_NUMBER`, `PR_URL`, `PR_WORKTREE`, `PR_FILE`…).
- Run them in a new terminal tab or window (iTerm2, Terminal, Ghostty, WezTerm, kitty or Alacritty, detected), or in the background, with live output, Stop and a notification when they end.
- From the Actions button on the Overview, with ⌥⌘1–9, or from a file's ⋯ menu. Each one can be limited to some repositories.

### Reviewing

- **Find in the current view** (⌘F, ⌘G / ⇧⌘G), with match case, whole word and regular expressions, in both versions of a diff or just the old or new one.
- Search results (⇧⌘F) are highlighted only in the new version of the code, which is what the search looks at.
- A **⋯ menu on files**, also on right-click in the file tree: Show Whole File, Open in Editor, View on GitHub, Reveal in Finder, Copy Path and Copy Full Path. It replaces the "Open file" button.
- **⌘-click** a file in the tree, a diff's file name or a search result to open it in its own tab.

### Faster, clearer

- A pull request shows its **Overview right away** (description, reviewers, checks, conversation) while it's checked out, with placeholders for what's still loading.
- **Settings** has sections (General, Appearance, GitHub, Quick actions, Comments, About) and saves as you change things.
- **Update check:** the app tells you when there's a newer release (or check from the app menu or Settings › About).
- Clearer setup for the browser extension: links to the extensions page in Chrome and Edge, the extension's folder path, and installing by drag and drop.

### Fixes

- Closing a pull request's tab while it was still loading could bring it back, out of date, when opened again.
- After a change on GitHub (a reply, a merge…) the app could show the pull request as it was before, until the next check.
- Dragging the divider next to the file tree could scroll the tree instead.

## 0.1.0

The first release: review GitHub pull requests in your own checkout, with comments that follow the code as it changes.
