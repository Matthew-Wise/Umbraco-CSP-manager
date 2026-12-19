# Main Content Composition

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Main Content Composition |
| Alias | `mainContentComposition` |
| Kind | Document Type |
| Icon | `icon-settings` |
| Description | Adds the main content area, where editors build the body of the page from blocks. |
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
| Content | 100 | — | — | Main Content | `mainContent` | [Main Content Block Grid](../../Data-Types/Block-Grid/Main-Content-Block-Grid.md) | `Umbraco.BlockGrid` | `Umbraco.Cms.Core.Models.Blocks.BlockGridModel` | No | 100 | The body of the page: text, videos, maps and the ticket checkout. |

## Used by

- Used as a composition by: [Article Listing Page](../ArticleListingPage.md), [Article Page](../ArticlePage.md), [Content Page](../ContentPage.md), [Home Page](../HomePage.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| [Main Content Block Grid](../../Data-Types/Block-Grid/Main-Content-Block-Grid.md) | `data-type` | New in this changeset |
| [Compositions](../Compositions.md) *(document-type-container)* | `document-type-container` | New in this changeset |
