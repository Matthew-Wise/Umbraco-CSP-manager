# SEO Composition

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | SEO Composition |
| Alias | `seoComposition` |
| Kind | Document Type |
| Icon | `icon-settings` |
| Description | Adds the meta title and meta description search engines show for this page. |
| Folder | [Document Types](../../Document-Types.md) / [Compositions](../Compositions.md) |
| Allowed at root | No |
| Vary by culture | Yes |
| Default template | — |
| Allowed templates | — |
| Allowed children | — |
| Compositions | — |

## Properties

| Tab | Tab Sort | Group | Group Sort | Name | Alias | Data Type | Editor | Value Type | Mandatory | Sort | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SEO | 600 | — | — | Meta Title | `metaTitle` | Textstring | `Umbraco.TextBox` | `System.String` | No | 100 | The title shown in search results and the browser tab. Falls back to the page name if this is not set. |
| SEO | 600 | — | — | Meta Description | `metaDescription` | Textarea | `Umbraco.TextArea` | `System.String` | No | 200 | The summary shown in search results. |

## Used by

- Used as a composition by: [Article Listing Page](../ArticleListingPage.md), [Article Page](../ArticlePage.md), [Content Page](../ContentPage.md), [Home Page](../HomePage.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| Textstring | `data-type` | Exists |
| Textarea | `data-type` | Exists |
| [Compositions](../Compositions.md) *(document-type-container)* | `document-type-container` | New in this changeset |
