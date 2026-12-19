# Article Page

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Article Page |
| Alias | `articlePage` |
| Kind | Document Type |
| Icon | `icon-newspaper color-light-blue` |
| Description | A single article, such as a brewing guide or a story about a coffee. |
| Folder | [Document Types](../Document-Types.md) |
| Allowed at root | No |
| Vary by culture | Yes |
| Default template | [Article Page](../Templates/Master/ArticlePage.md) |
| Allowed templates | [Article Page](../Templates/Master/ArticlePage.md) |
| Allowed children | — |
| Compositions | [Main Content Composition](Compositions/MainContentComposition.md), [SEO Composition](Compositions/SeoComposition.md), [Visibility Composition](Compositions/VisibilityComposition.md) |

## Properties

| Tab | Tab Sort | Group | Group Sort | Name | Alias | Data Type | Editor | Value Type | Mandatory | Sort | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Article | 0 | — | — | Article Date | `articleDate` | Date Picker | `Umbraco.DateTime` | `System.DateTime` | Yes | 100 | The date shown on the article and used to order the listing. |
| Article | 0 | — | — | Article Summary | `articleSummary` | Textarea | `Umbraco.TextArea` | `System.String` | No | 200 | One or two sentences shown on the listing page. |

Invariant: `articleDate`

## Used by

- Allowed as a child of: [Article Listing Page](ArticleListingPage.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| [Main Content Composition](Compositions/MainContentComposition.md) | `document-type` | New in this changeset |
| [SEO Composition](Compositions/SeoComposition.md) | `document-type` | New in this changeset |
| [Visibility Composition](Compositions/VisibilityComposition.md) | `document-type` | New in this changeset |
| Date Picker | `data-type` | Exists |
| Textarea | `data-type` | Exists |
| [Article Page](../Templates/Master/ArticlePage.md) | `template` | New in this changeset |
