# Content Page

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Content Page |
| Alias | `contentPage` |
| Kind | Document Type |
| Icon | `icon-document color-light-blue` |
| Description | A general page of text and blocks, such as an about page, a venue or an event. |
| Folder | [Document Types](../Document-Types.md) |
| Allowed at root | No |
| Vary by culture | Yes |
| Default template | [Content Page](../Templates/Master/ContentPage.md) |
| Allowed templates | [Content Page](../Templates/Master/ContentPage.md) |
| Allowed children | [Content Page](ContentPage.md), [Article Listing Page](ArticleListingPage.md) |
| Compositions | [Main Content Composition](Compositions/MainContentComposition.md), [SEO Composition](Compositions/SeoComposition.md), [Visibility Composition](Compositions/VisibilityComposition.md) |

## Properties

No own properties: everything is inherited from the compositions listed above.

## Used by

- Allowed as a child of: [Home Page](HomePage.md), [Content Page](ContentPage.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| [Article Listing Page](ArticleListingPage.md) | `document-type` | New in this changeset |
| [Main Content Composition](Compositions/MainContentComposition.md) | `document-type` | New in this changeset |
| [SEO Composition](Compositions/SeoComposition.md) | `document-type` | New in this changeset |
| [Visibility Composition](Compositions/VisibilityComposition.md) | `document-type` | New in this changeset |
| [Content Page](../Templates/Master/ContentPage.md) | `template` | New in this changeset |
