# YouTube Video

> **Status:** applied 2026-12-19 via MCP

> **Element type**: used inside block editors; not routable as a page.

## Definition

| Setting | Value |
|---|---|
| Name | YouTube Video |
| Alias | `youtubeVideo` |
| Kind | Element Type |
| Icon | `icon-video` |
| Description | A YouTube video, played from youtube-nocookie.com so it sets no cookies until it is played. |
| Folder | [Document Types](../../Document-Types.md) / [Elements](../Elements.md) |
| Allowed at root | No |
| Vary by culture | No |
| Allowed children | — |
| Compositions | — |

## Properties

| Tab | Tab Sort | Group | Group Sort | Name | Alias | Data Type | Editor | Value Type | Mandatory | Sort | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| — | — | Content | 0 | Title | `title` | Textstring | `Umbraco.TextBox` | `System.String` | No | 100 | Shown above the video and used as the frame title for screen readers. Falls back to "Video" if this is not set. |
| — | — | Content | 0 | Video ID | `videoId` | Textstring | `Umbraco.TextBox` | `System.String` | Yes | 200 | The 11 characters at the end of the YouTube address, for example `AI4ynXzkSQo`. |

## Used by

- Registered as a block in: [Main Content Block Grid](../../Data-Types/Block-Grid/Main-Content-Block-Grid.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| Textstring | `data-type` | Exists |
| [Elements](../Elements.md) *(document-type-container)* | `document-type-container` | New in this changeset |
