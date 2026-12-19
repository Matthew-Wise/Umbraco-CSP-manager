# Umbraco schema requirements docs

The content model of the CSP Manager test site (`src/Umbraco.Community.CSPManager.TestSite`), written with the Umbraco content-modelling skills before it was created. The site holds two sample sites that need clearly different Content Security Policies, so every policy level of CSP Manager has something real to show:

- **Nordlys Coffee Roasters**, a coffee roaster brand site in English and Danish.
- **Harbourside Live**, an events and ticketing site on a second hostname.

Both sites share this one set of document types. What each site's policies are, and why, is in the test site's [README](../../README.md).

- Requirements doc location: `src/Umbraco.Community.CSPManager.TestSite/docs/umbraco-schema/` (recorded here so later sessions do not ask again). It sits beside the test site rather than in the repository's `docs/` folder, which is the published documentation site.
- Changesets: [CSP sample sites](_changesets/2026-12-19-csp-sample-sites.md) (applied)
- [Data Types](Data-Types.md)
- [Document Types](Document-Types.md)
- [Templates](Templates.md)
