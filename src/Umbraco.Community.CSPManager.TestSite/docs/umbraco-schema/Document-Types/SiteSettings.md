# Site Settings

> **Status:** applied 2026-12-19 via MCP

## Definition

| Setting | Value |
|---|---|
| Name | Site Settings |
| Alias | `siteSettings` |
| Kind | Document Type |
| Icon | `icon-settings color-green` |
| Description | Holds the settings that apply to a whole site: its name, fonts, footer and analytics. One per site, under its home page. |
| Folder | [Document Types](../Document-Types.md) |
| Allowed at root | No |
| Vary by culture | Yes |
| Default template | — |
| Allowed templates | — |
| Allowed children | — |
| Compositions | — |

## Properties

| Tab | Tab Sort | Group | Group Sort | Name | Alias | Data Type | Editor | Value Type | Mandatory | Sort | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| General | 0 | — | — | Site Name | `siteName` | Textstring | `Umbraco.TextBox` | `System.String` | Yes | 100 | Shown in the header and in the browser tab after each page title. |
| Header | 1 | — | — | Google Fonts Family | `googleFontsFamily` | Textstring | `Umbraco.TextBox` | `System.String` | No | 100 | The family parameter of a Google Fonts address, for example `Fraunces:wght@400;700`. Leave blank to use the system fonts and load nothing from Google. |
| Footer | 2 | — | — | Footer Text | `footerText` | Textarea | `Umbraco.TextArea` | `System.String` | No | 100 | The line at the bottom of every page. |
| Scripts | 3 | — | — | Analytics Provider | `analyticsProvider` | [Analytics Provider Dropdown](../Data-Types/Dropdown/Analytics-Provider-Dropdown.md) | `Umbraco.DropDown.Flexible` | `System.String` | No | 100 | The analytics script added to every page in this language. Leave blank for none. |
| Scripts | 3 | — | — | Analytics ID | `analyticsId` | Textstring | `Umbraco.TextBox` | `System.String` | No | 200 | For Google Analytics the measurement ID, for example `G-XXXXXXXXXX`. For Plausible the site domain, for example `nordlys.example`. |

Invariant: `siteName`, `googleFontsFamily`

## Used by

- Allowed as a child of: [Home Page](HomePage.md)
- Read by the master template from the home page of the page being rendered

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| Textstring | `data-type` | Exists |
| Textarea | `data-type` | Exists |
| [Analytics Provider Dropdown](../Data-Types/Dropdown/Analytics-Provider-Dropdown.md) | `data-type` | New in this changeset |
