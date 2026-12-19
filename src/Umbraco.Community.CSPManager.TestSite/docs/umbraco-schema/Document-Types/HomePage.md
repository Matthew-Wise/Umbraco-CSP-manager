# Home Page

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Home Page |
| Alias | `homePage` |
| Kind | Document Type |
| Icon | `icon-home color-light-blue` |
| Description | The front page of a site and the parent of every other page on it. Each sample site has one, with its hostnames. |
| Folder | [Document Types](../Document-Types.md) |
| Allowed at root | Yes |
| Vary by culture | Yes |
| Default template | [Home Page](../Templates/Master/HomePage.md) |
| Allowed templates | [Home Page](../Templates/Master/HomePage.md) |
| Allowed children | [Content Page](ContentPage.md), [Article Listing Page](ArticleListingPage.md), [Site Settings](SiteSettings.md) |
| Compositions | [Main Content Composition](Compositions/MainContentComposition.md), [SEO Composition](Compositions/SeoComposition.md) |

## Properties

| Tab | Tab Sort | Group | Group Sort | Name | Alias | Data Type | Editor | Value Type | Mandatory | Sort | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Hero | 0 | — | — | Hero Title | `heroTitle` | Textstring | `Umbraco.TextBox` | `System.String` | Yes | 100 | The large heading at the top of the home page. |
| Hero | 0 | — | — | Hero Text | `heroText` | Textarea | `Umbraco.TextArea` | `System.String` | No | 200 | One or two sentences under the heading. |

## Used by

- Allowed as a child of: —

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| [Content Page](ContentPage.md) | `document-type` | New in this changeset |
| [Article Listing Page](ArticleListingPage.md) | `document-type` | New in this changeset |
| [Site Settings](SiteSettings.md) | `document-type` | New in this changeset |
| [Main Content Composition](Compositions/MainContentComposition.md) | `document-type` | New in this changeset |
| [SEO Composition](Compositions/SeoComposition.md) | `document-type` | New in this changeset |
| Textstring | `data-type` | Exists |
| Textarea | `data-type` | Exists |
| [Home Page](../Templates/Master/HomePage.md) | `template` | New in this changeset |
