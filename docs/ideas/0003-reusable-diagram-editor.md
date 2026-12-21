# 0003 · Reusable diagram editor for applications in other repos

- **Status:** captured
- **Scope:** TBD (decided by `/spec`: `system`, or the name of one app)
- **Captured:** 2026-12-20
- **Spec:** _none yet_

## Original idea

> turn the diagram drawing & editing capability into a reusable library.
> I want to use it in multiple applications I build.
>
> The applications are in other git repos.
> What are the options?

## Q&A log

### 2026-12-20 · idea · Q1
**Asked by:** user
**Q:** "The applications are in other git repos. What are the options?"
**Options offered:** free text
**A:** (summary) The code is already a library, [`libs/diagram-editor`](../../libs/diagram-editor/README.md), but only this repo can use it: it has no build step and is marked `private`. Its dependency `edge-layouter` can already be packed and installed elsewhere, so both packages have to be delivered. There are two separate choices.

How the other repos get it:

1. Public npm packages: normal installs and version numbers; needs an npm scope, a release process and care with breaking changes.
2. GitHub Packages: the same release work, but every computer and CI job that installs it needs a token, even for public packages.
3. Package files (`.tgz`) attached to GitHub releases: no registry or account; updates are manual, and the editor's dependency on `edge-layouter` has to be bundled or installed by hand.
4. Git dependency, submodule or copied source: no release step, but npm can't install a subfolder of a git repo, and the other repos would take on this repo's build or drift apart.

What the applications embed:

- A. The Preact component as it is: least work; suits Preact applications, and others can mount it with Preact's `render`.
- B. A framework-neutral `mount(element, options)` function, or a custom element, around it: works with any framework.
- C. A React version: only useful if all applications use React.

Recommended: 1 with B, trying it first with a package file in one real application. It depends on which frameworks the applications use and whether the packages may be public.
**Effect:** None yet; `/spec` decides.
