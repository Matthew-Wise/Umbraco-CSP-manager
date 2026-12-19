# Map

> **Status:** applied 2026-12-19 via MCP

> **Element type**: used inside block editors; not routable as a page.

## Definition

| Setting | Value |
|---|---|
| Name | Map |
| Alias | `map` |
| Kind | Element Type |
| Icon | `icon-map-location` |
| Description | A map of one location, from OpenStreetMap, with a marker on it. |
| Folder | [Document Types](../../Document-Types.md) / [Elements](../Elements.md) |
| Allowed at root | No |
| Vary by culture | No |
| Allowed children | — |
| Compositions | — |

## Properties

| Tab | Tab Sort | Group | Group Sort | Name | Alias | Data Type | Editor | Value Type | Mandatory | Sort | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| — | — | Content | 0 | Title | `title` | Textstring | `Umbraco.TextBox` | `System.String` | No | 100 | Shown above the map, for example the venue name. |
| — | — | Content | 0 | Latitude | `latitude` | [Coordinate Decimal](../../Data-Types/Decimal/Coordinate-Decimal.md) | `Umbraco.Decimal` | `System.Decimal` | Yes | 200 | Decimal degrees, for example `55.676098`. |
| — | — | Content | 0 | Longitude | `longitude` | [Coordinate Decimal](../../Data-Types/Decimal/Coordinate-Decimal.md) | `Umbraco.Decimal` | `System.Decimal` | Yes | 300 | Decimal degrees, for example `12.568337`. |

## Used by

- Registered as a block in: [Main Content Block Grid](../../Data-Types/Block-Grid/Main-Content-Block-Grid.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| Textstring | `data-type` | Exists |
| [Coordinate Decimal](../../Data-Types/Decimal/Coordinate-Decimal.md) | `data-type` | New in this changeset |
| [Elements](../Elements.md) *(document-type-container)* | `document-type-container` | New in this changeset |
