# Main Content Block Grid

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Main Content Block Grid |
| Property editor | `Umbraco.BlockGrid` |
| Editor UI | `Umb.PropertyEditorUi.BlockGrid` |
| Database type | — |
| Folder | [Data Types](../../Data-Types.md) / [Block Grid](../Block-Grid.md) |

## Configuration

Grid columns: 12.

| Group | Content element | Settings element | At root | In areas | Column spans |
|---|---|---|---|---|---|
| — | [Rich Text](../../Document-Types/Elements/RichText.md) | — | Yes | No | 12 |
| — | [YouTube Video](../../Document-Types/Elements/YoutubeVideo.md) | — | Yes | No | 12 |
| — | [Map](../../Document-Types/Elements/Map.md) | — | Yes | No | 12 |
| — | [Ticket Checkout](../../Document-Types/Elements/TicketCheckout.md) | — | Yes | No | 12 |

Block labels, so editors can tell the blocks apart in the grid: Rich Text `Rich text`, YouTube Video `YouTube video: {umbValue: videoId}`, Map `Map: {umbValue: title}`, Ticket Checkout `Ticket checkout: {umbValue: title}`.

## Used by

| Content type | Property | Alias |
|---|---|---|
| [Main Content Composition](../../Document-Types/Compositions/MainContentComposition.md) | Main Content | `mainContent` |

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| [Block Grid](../Block-Grid.md) *(data-type-container)* | `data-type-container` | New in this changeset |
| [Rich Text](../../Document-Types/Elements/RichText.md) | `document-type` | New in this changeset |
| [YouTube Video](../../Document-Types/Elements/YoutubeVideo.md) | `document-type` | New in this changeset |
| [Map](../../Document-Types/Elements/Map.md) | `document-type` | New in this changeset |
| [Ticket Checkout](../../Document-Types/Elements/TicketCheckout.md) | `document-type` | New in this changeset |
