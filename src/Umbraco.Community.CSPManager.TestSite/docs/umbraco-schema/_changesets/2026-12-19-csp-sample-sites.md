# Changeset: CSP sample sites

> **Status:** applied 2026-12-19 via MCP

## Summary

Replaces the test site's old sample model (`homepage`, `contentPage` and the `cspSettings` nonce composition) with one shared model for two sample sites that need clearly different Content Security Policies: Nordlys Coffee Roasters, in English and Danish, and Harbourside Live, an events and ticketing site on a second hostname. It adds four page types, a site settings type, three compositions, four block elements for the main content Block Grid, four data types and five templates.

The old types are not updated: the test site's database is not committed, so a fresh site imports only this model, and the old uSync files are removed with this change.

Two departures from the conventions, both because one install holds two sites:

- **Site settings sits under each home page, not at the content root.** Each site has its own settings node (fonts and analytics differ by site), and the master template finds it as a child of the current site's home page. With two settings nodes at the root, a page would need a picker to know which one is its own.
- **Every page type varies by culture**, although only the coffee site has a second language. One model serves both sites; the events site simply has one language.

Approved by Matt in the project thread on 2026-12-19 ("go for it", on the proposal to replace the sample content and doc types with these two sites). The pages themselves are reviewed in the pull request.

## Requirements pages

| Order | Requirements page | Kind | Action |
|---|---|---|---|
| 1 | [Analytics Provider Dropdown](../Data-Types/Dropdown/Analytics-Provider-Dropdown.md) | Data type | Create |
| 2 | [Coordinate Decimal](../Data-Types/Decimal/Coordinate-Decimal.md) | Data type | Create |
| 3 | [SEO Composition](../Document-Types/Compositions/SeoComposition.md) | Composition | Create |
| 4 | [Visibility Composition](../Document-Types/Compositions/VisibilityComposition.md) | Composition | Create |
| 5 | [Rich Text](../Document-Types/Elements/RichText.md) | Element type | Create |
| 6 | [YouTube Video](../Document-Types/Elements/YoutubeVideo.md) | Element type | Create |
| 7 | [Map](../Document-Types/Elements/Map.md) | Element type | Create |
| 8 | [Ticket Checkout](../Document-Types/Elements/TicketCheckout.md) | Element type | Create |
| 9 | [Main Content Block Grid](../Data-Types/Block-Grid/Main-Content-Block-Grid.md) | Block Grid data type | Create |
| 10 | [Main Content Composition](../Document-Types/Compositions/MainContentComposition.md) | Composition | Create |
| 11 | [Article Listing Page Collection View](../Data-Types/Collection-View/Article-Listing-Page-Collection-View.md) | Collection view data type | Create |
| 12 | [Master](../Templates/Master.md) | Template | Create |
| 13 | [Home Page](../Templates/Master/HomePage.md) | Template | Create |
| 14 | [Content Page](../Templates/Master/ContentPage.md) | Template | Create |
| 15 | [Article Listing Page](../Templates/Master/ArticleListingPage.md) | Template | Create |
| 16 | [Article Page](../Templates/Master/ArticlePage.md) | Template | Create |
| 17 | [Site Settings](../Document-Types/SiteSettings.md) | Document type | Create |
| 18 | [Article Page](../Document-Types/ArticlePage.md) | Document type | Create |
| 19 | [Article Listing Page](../Document-Types/ArticleListingPage.md) | Document type | Create |
| 20 | [Content Page](../Document-Types/ContentPage.md) | Document type | Create |
| 21 | [Home Page](../Document-Types/HomePage.md) | Document type | Create |

## Apply checklist

- [x] 1. Create data type folder `Dropdown` and data type `Analytics Provider Dropdown`
- [x] 2. Create data type folder `Decimal` and data type `Coordinate Decimal`
- [x] 3. Create document type folder `Compositions`, then composition `seoComposition`, then fix-up (sorts, descriptions, culture)
- [x] 4. Create composition `visibilityComposition`, then fix-up (sorts, descriptions, culture, `umbracoNaviHide` invariant)
- [x] 5. Create document type folder `Elements`, then element `richText`, move it into `Elements`, then fix-up
- [x] 6. Create element `youtubeVideo`, move it into `Elements`, then fix-up
- [x] 7. Create element `map`, move it into `Elements`, then fix-up
- [x] 8. Create element `ticketCheckout`, move it into `Elements`, then fix-up
- [x] 9. Create data type folder `Block Grid` and data type `Main Content Block Grid`
- [x] 10. Create composition `mainContentComposition`, then fix-up (sorts, descriptions, culture)
- [x] 11. Create data type folder `Collection View` and data type `Article Listing Page Collection View`
- [x] 12. Create template `master`
- [x] 13. Create template `homePage` under `master`
- [x] 14. Create template `contentPage` under `master`
- [x] 15. Create template `articleListingPage` under `master`
- [x] 16. Create template `articlePage` under `master`
- [x] 17. Create document type `siteSettings`, then fix-up (tab sorts, mandatory, descriptions, culture, invariant properties)
- [x] 18. Create document type `articlePage`, then fix-up (sorts, mandatory, descriptions, culture, template)
- [x] 19. Create document type `articleListingPage`, then fix-up (culture, template, collection view)
- [x] 20. Create document type `contentPage`, then fix-up (culture, template)
- [x] 21. Create document type `homePage`, then fix-up (sorts, mandatory, descriptions, culture, template, allowed at root)
- [x] 22. Set allowed children on `articleListingPage`: `articlePage`, `articleListingPage`
- [x] 23. Set allowed children on `contentPage`: `contentPage`, `articleListingPage`
- [x] 24. Set allowed children on `homePage`: `contentPage`, `articleListingPage`, `siteSettings`
- [x] 25. Verify every requirements doc against the site and set each status line

## Apply log

Applied with the Umbraco Developer MCP CLI (`@umbraco-cms/mcp-dev` 18.3.2) against Umbraco 18. Every type was read back with `get-document-type-by-id` after its fix-up: property counts, sorts, mandatory flags, culture variation, templates, collection and allowed children match these pages. Icon colours were not checked (the MCP cannot validate them).

- The 18.3 create tools set descriptions, mandatory, property sorts and culture variation themselves, so the fix-up pass only set tab and group sorts, templates, the collection and allowed children.
- New element types come back with `allowedInLibrary` true; the fix-up set it to false on the four block elements, which are only used in the Block Grid.
- The data types, compositions, elements, templates, page types and content were then written to `uSync/v18` by uSync on save, and a fresh database was checked to import them.
