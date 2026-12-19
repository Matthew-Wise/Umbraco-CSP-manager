# CSP Manager test site

The development site for CSP Manager (`https://localhost:44370`). It holds two small sample sites that need clearly different Content Security Policies, so every policy level of CSP Manager has something real to show. Both share one content model, written down before it was built in [docs/umbraco-schema](docs/umbraco-schema/README.md).

## Getting started

```bash
dotnet run --project src/Umbraco.Community.CSPManager.TestSite --launch-profile Umbraco.Web.UI
```

On a new database (delete `umbraco/Data` to start again) the site installs itself, uSync imports the content model and both sites (`uSync:Settings:ImportOnFirstBoot` in `appsettings.Development.json`), and [SamplePolicySeeder](SampleSites/SamplePolicySeeder.cs) adds the policies below. The backoffice login is `admin@example.com` / `1234567890`.

An existing database from before the sample sites keeps its old document types and content: uSync adds, it doesn't remove. Start from a new database instead.

## The sites

| Site | Hostnames | Languages |
|---|---|---|
| **Nordlys Coffee Roasters**, a coffee roaster | `localhost:44370` (English), `localhost:44370/da` (Danish) | en-US, da-DK |
| **Harbourside Live**, events and ticketing | `localhost:44370/events`, `events.localhost:44370` | en-US |

`events.localhost` resolves to your own machine in Chrome, Edge and Firefox, so it works as a second domain without editing the hosts file.

What each site loads from elsewhere, and so what its policy has to allow:

| Page | Loads | Directives |
|---|---|---|
| Every Nordlys page | Google Fonts | `style-src` fonts.googleapis.com, `font-src` fonts.gstatic.com |
| Every English Nordlys page | Google Analytics, with an inline config script | `script-src`, `connect-src`, `img-src` for the Google hosts, plus the nonce |
| Every Danish Nordlys page | Plausible instead of Google Analytics | `script-src`, `connect-src` plausible.io |
| [How to Brew with a V60](https://localhost:44370/journal/how-to-brew-with-a-v60/) | A YouTube video (youtube-nocookie.com) | `frame-src` |
| Every Harbourside page | Nothing third party | — |
| [Venues](https://localhost:44370/events/venues/) and the venue pages below it | An OpenStreetMap embed | `frame-src` www.openstreetmap.org |
| [Tickets](https://localhost:44370/events/tickets/) | Stripe.js and its frames | `script-src`, `frame-src`, `connect-src` for the Stripe hosts |

The analytics IDs are made up. The Ticket Checkout block only shows Stripe's card form when you give it a Stripe test mode publishable key; without one it still loads Stripe.js, so the policy is exercised either way, and the block says when Stripe.js was blocked.

## The policies

| Policy | Content | Culture | Type | Applies to | Shows |
|---|---|---|---|---|---|
| Frontend | — | — | — | — | A strict default: `'self'` only |
| Nordlys | Nordlys Coffee Roasters | All | Complete | The site | Google Fonts and Google Analytics |
| Nordlys (da-DK) | Nordlys Coffee Roasters | da-DK | Complete | The site | A culture policy replacing the site policy: Plausible, no Google Analytics |
| V60 article | How to Brew with a V60 | All | Inherit and add | This page only | Adds YouTube to whichever language's site policy applies |
| Harbourside | Harbourside Live | All | Complete | The site | A strict site policy |
| Venues | Venues | All | Inherit and add | This page and below | Adds OpenStreetMap to a whole section |
| Tickets | Tickets | All | Inherit and add | This page only | Adds Stripe to one page, next to a strict default |

The seeder runs once per database, and only if there are no node policies yet, so it never overwrites yours. The Playwright tests delete every node policy and reset Frontend, and the seeder doesn't put them back. To seed them again, delete the `CspManager.TestSite.SamplePolicies` row from `umbracoKeyValue` and the node policies, then restart; or start from a new database. Set `TestSite:SeedSamplePolicies` to `false` to turn it off.

## Notes for changing the sites

- Nothing on these pages uses a `style` attribute, because a policy without `'unsafe-inline'` blocks those. Umbraco's default block grid partials set the grid sizes in style attributes, so the copies in `Views/Partials/blockgrid` use the data attributes and `wwwroot/css/site.css` instead.
- Inline scripts and style blocks use CSP Manager's `csp-manager-add-nonce` tag helper.
- Change the content model the way it was made: update the requirements doc in `docs/umbraco-schema` with the content-modelling skills, then apply it. uSync writes the result to `uSync/v18` when you save.
- The Playwright specs (`src/Umbraco.Community.CSPManager/Client/tests`) use these sites through `tests/helpers/test-constants.ts`.
