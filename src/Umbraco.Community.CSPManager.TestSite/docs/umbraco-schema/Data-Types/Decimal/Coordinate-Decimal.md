# Coordinate Decimal

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Coordinate Decimal |
| Property editor | `Umbraco.Decimal` |
| Editor UI | `Umb.PropertyEditorUi.Decimal` |
| Database type | `Decimal` |
| Folder | [Data Types](../../Data-Types.md) / [Decimal](../Decimal.md) |

## Configuration

Minimum: -180.
Maximum: 180.
Step size: 0.000001.

## Used by

| Content type | Property | Alias |
|---|---|---|
| [Map](../../Document-Types/Elements/Map.md) | Latitude | `latitude` |
| [Map](../../Document-Types/Elements/Map.md) | Longitude | `longitude` |

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| [Decimal](../Decimal.md) *(data-type-container)* | `data-type-container` | New in this changeset |
