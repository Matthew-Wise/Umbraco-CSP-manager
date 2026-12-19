# Visibility Composition

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Visibility Composition |
| Alias | `visibilityComposition` |
| Kind | Document Type |
| Icon | `icon-settings` |
| Description | Adds the setting that hides this page from the site navigation. |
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
| Visibility | 900 | — | — | Hide From Navigation | `umbracoNaviHide` | True/false | `Umbraco.TrueFalse` | `System.Boolean` | No | 100 | Turn on to leave this page out of the menu. The page can still be visited. Off by default. |

Invariant: `umbracoNaviHide`

## Used by

- Used as a composition by: [Article Listing Page](../ArticleListingPage.md), [Article Page](../ArticlePage.md), [Content Page](../ContentPage.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| True/false | `data-type` | Exists |
| [Compositions](../Compositions.md) *(document-type-container)* | `document-type-container` | New in this changeset |
