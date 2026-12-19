# Ticket Checkout

> **Status:** applied 2026-12-19 via MCP

> **Element type**: used inside block editors; not routable as a page.

## Definition

| Setting | Value |
|---|---|
| Name | Ticket Checkout |
| Alias | `ticketCheckout` |
| Kind | Element Type |
| Icon | `icon-credit-card` |
| Description | A ticket payment form that loads Stripe.js and, given a publishable key, the Stripe card form. |
| Folder | [Document Types](../../Document-Types.md) / [Elements](../Elements.md) |
| Allowed at root | No |
| Vary by culture | No |
| Allowed children | — |
| Compositions | — |

## Properties

| Tab | Tab Sort | Group | Group Sort | Name | Alias | Data Type | Editor | Value Type | Mandatory | Sort | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| — | — | Content | 0 | Title | `title` | Textstring | `Umbraco.TextBox` | `System.String` | Yes | 100 | — |
| — | — | Content | 0 | Text | `text` | Textarea | `Umbraco.TextArea` | `System.String` | No | 200 | Shown above the form, for example what the ticket includes. |
| — | — | Content | 0 | Publishable Key | `publishableKey` | Textstring | `Umbraco.TextBox` | `System.String` | No | 300 | A Stripe test mode publishable key, starting `pk_test_`. Leave blank to load Stripe.js without a card form. |

## Used by

- Registered as a block in: [Main Content Block Grid](../../Data-Types/Block-Grid/Main-Content-Block-Grid.md)

## Dependencies

| Artifact | Type | Flags |
|---|---|---|
| Textstring | `data-type` | Exists |
| Textarea | `data-type` | Exists |
| [Elements](../Elements.md) *(document-type-container)* | `document-type-container` | New in this changeset |
