# Therefore

Therefore is a local-first, browser-based curriculum for learning logic, critical reasoning, systems engineering, and AI-assisted reasoning.

The published site contains **13 modules and 53 lessons**, with worked examples, quizzes, prose labs, journals, worksheets, planning and review tools, search, export, and light/dark themes.

## View the site

- Open [the GitHub Pages site](https://superxor.github.io/therefore/).
- Or open `index.html` in a modern browser.

The `gh-pages` branch contains the generated static website. The repository does not require accounts, a Node runtime, a backend server, or runtime CDN assets.

## What is included

- `index.html` and the other top-level pages for review, search, export, and the glossary
- `learn/` with the lesson pages and their interactive examples
- `static/` with local JavaScript, CSS, curriculum data, and vendored KaTeX assets
- `narration/` with text narration for lessons
- `.nojekyll` for static GitHub Pages hosting

## Privacy and storage

Therefore is designed to work locally. It does not require an account, telemetry, or external AI calls. Learner progress and preferences are stored in the browser's `localStorage`; clearing site data in the browser removes that stored information.

## Repository contents

This branch is a static snapshot of the Therefore curriculum. Future updates should be generated from the source project and published to this branch so the HTML, JavaScript, data, and local assets stay synchronized.
