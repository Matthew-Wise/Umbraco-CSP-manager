# Analytics Provider Dropdown

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Analytics Provider Dropdown |
| Property editor | `Umbraco.DropDown.Flexible` |
| Editor UI | `Umb.PropertyEditorUi.Dropdown` |
| Database type | `Nvarchar` |
| Folder | [Data Types](../../Data-Types.md) / [Dropdown](../Dropdown.md) |

## Configuration

Single choice.

| Setting | Value |
|---|---|
| `multiple` | `false` |
| `items` | `Google Analytics`, `Plausible` |

## Used by

| Content type | Property | Alias |
|---|---|---|
| [Site Settings](../../Document-Types/SiteSettings.md) | Analytics Provider | `analyticsProvider` |

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| [Dropdown](../Dropdown.md) *(data-type-container)* | `data-type-container` | New in this changeset |
